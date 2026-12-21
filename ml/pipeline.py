"""
Umida — ML-пайплайн (демонстрационные данные).

1. Генерирует СИНТЕТИЧЕСКИЙ, но правдоподобный набор данных по Ташкенту:
   сетка 250×250 м × 24 часа, факторы риска и «наблюдённые» инциденты.
2. Обучает LightGBM (бинарная классификация: был ли инцидент в ячейке в этот час).
3. Считает SHAP-значения (TreeExplainer) для каждой ячейки и часа.
4. Экспортирует JSON для фронтенда в web/public/data/.

Никаких персональных данных: только агрегаты по ячейкам и анонимные отметки.
Запуск:  python ml/pipeline.py
"""
from __future__ import annotations

import json
import math
import warnings
from pathlib import Path

import lightgbm as lgb
import numpy as np
import pandas as pd
import shap
from scipy.ndimage import gaussian_filter
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import train_test_split

warnings.filterwarnings("ignore", category=UserWarning)
warnings.filterwarnings("ignore", message=".*eval_set.*")
SEED = 20261221
rng = np.random.default_rng(SEED)
OUT = Path(__file__).resolve().parent.parent / "web" / "public" / "data"
OUT.mkdir(parents=True, exist_ok=True)

# ------------------------------------------------------------------ геометрия
KY = 111.32
KX = 111.32 * math.cos(math.radians(41.31))
BOX = dict(s=41.262, n=41.362, w=69.195, e=69.345)
DLAT, DLNG = 0.25 / KY, 0.25 / KX
ROWS = math.ceil((BOX["n"] - BOX["s"]) / DLAT)
COLS = math.ceil((BOX["e"] - BOX["w"]) / DLNG)
N = ROWS * COLS
CENTER = (41.3111, 69.2797)

rr, cc = np.meshgrid(np.arange(ROWS), np.arange(COLS), indexing="ij")
LAT = (BOX["s"] + (rr + 0.5) * DLAT).ravel()
LNG = (BOX["w"] + (cc + 0.5) * DLNG).ravel()


def dist_km(lat1, lng1, lat2, lng2):
    return np.hypot((np.asarray(lng2) - lng1) * KX, (np.asarray(lat2) - lat1) * KY)


# Станции метро (приблизительные координаты)
STATIONS = [
    ("Чиланзар", 41.2738, 69.2039), ("Мирзо Улугбек", 41.2826, 69.2155), ("Новза", 41.2924, 69.2245),
    ("Миллий бог", 41.3029, 69.2420), ("Бунёдкор", 41.3049, 69.2502), ("Пахтакор", 41.3088, 69.2633),
    ("Мустакиллик майдони", 41.3058, 69.2717), ("Амир Темур хиёбони", 41.3111, 69.2797),
    ("Хамид Олимжон", 41.3156, 69.2944), ("Пушкин", 41.3197, 69.3058), ("Буюк Ипак Йули", 41.3264, 69.3317),
    ("Беруний", 41.3445, 69.2058), ("Тинчлик", 41.3328, 69.2156), ("Чорсу", 41.3263, 69.2350),
    ("Гафур Гулом", 41.3196, 69.2507), ("Алишер Навои", 41.3115, 69.2584), ("Космонавтлар", 41.3021, 69.2820),
    ("Ойбек", 41.2970, 69.2795), ("Ташкент", 41.2925, 69.2885), ("Машинасозлар", 41.2960, 69.3112),
    ("Дустлик", 41.2900, 69.3180), ("Юнус Ражабий", 41.3185, 69.2858), ("Абдулла Кодирий", 41.3285, 69.2832),
    ("Минор", 41.3410, 69.2843), ("Бодомзор", 41.3500, 69.2869),
]
# Плохо освещённые/малолюдные территории (парки, промзоны) — синтетика
AREAS = [
    ("Миллий бог", 41.3035, 69.2395, 0.70), ("набережная Анхора", 41.3205, 69.2650, 0.45),
    ("Японский сад", 41.3420, 69.3330, 0.50), ("Экопарк", 41.3105, 69.2930, 0.40),
    ("парк Бобура", 41.2960, 69.3020, 0.55), ("промзона", 41.2700, 69.2900, 0.90),
    ("гаражный массив", 41.3550, 69.2300, 0.70),
]


def smooth_noise(sigma=2.5):
    f = gaussian_filter(rng.random((ROWS, COLS)), sigma)
    return ((f - f.min()) / (f.max() - f.min())).ravel()


NA, NB = smooth_noise(), smooth_noise()

d_center = dist_km(LAT, LNG, *CENTER)
st_d = np.stack([dist_km(LAT, LNG, s[1], s[2]) for s in STATIONS])
stop_km = st_d.min(0)
stop_idx = st_d.argmin(0)
park = np.max(np.stack([np.exp(-(dist_km(LAT, LNG, a[1], a[2]) / a[3]) ** 2) for a in AREAS]), 0)

# Ночная освещённость, 0..1 — синтетика (центр и метро светлее, парки темнее); в пилоте — снимки VIIRS
LIGHT = np.clip(0.2 + 0.6 * np.exp(-d_center / 3.2) + 0.25 * np.exp(-stop_km / 0.5) - 0.45 * park
                + 0.3 * (NA - 0.5), 0.03, 0.98)
# Базовая плотность пешеходов
F0 = np.clip(0.1 + 0.75 * np.exp(-d_center / 2.8) + 0.45 * np.exp(-stop_km / 0.45) - 0.3 * park
             + 0.3 * (NB - 0.5), 0.02, 1.3)

# --------------------------------------------------------- места «Call Umida»
TYPES = [("Супермаркет", 0.4), ("Кафе", 0.15), ("Аптека", 0.6), ("Отель", 1.0), ("АЗС", 1.0), ("ТЦ", 0.0)]
safe = []


def add_safe(lat, lng):
    t, p24 = TYPES[rng.integers(len(TYPES))]
    safe.append(dict(id=len(safe), name=f"{t} №{len(safe) + 1}", type=t,
                     lat=round(float(lat), 5), lng=round(float(lng), 5), h24=bool(rng.random() < p24)))


for _, la, ln in STATIONS:
    for _ in range(1 + int(rng.random() < 0.5)):
        add_safe(la + rng.normal() * 0.12 / KY, ln + rng.normal() * 0.12 / KX)
while len(safe) < 60:
    i = rng.integers(N)
    if rng.random() < F0[i] ** 2.2:
        add_safe(LAT[i] + rng.normal() * 0.08 / KY, LNG[i] + rng.normal() * 0.08 / KX)
S_LAT = np.array([p["lat"] for p in safe])
S_LNG = np.array([p["lng"] for p in safe])
S_24 = np.array([p["h24"] for p in safe])
sd_all = np.stack([dist_km(LAT, LNG, S_LAT[k], S_LNG[k]) for k in range(len(safe))])  # [K, N]
safe_day_km, safe_day_id = sd_all.min(0), sd_all.argmin(0)
sd_night = np.where(S_24[:, None], sd_all, 99)
safe_night_km, safe_night_id = sd_night.min(0), sd_night.argmin(0)

# ------------------------------------------- анонимные отметки «здесь страшно»
reports = []
for _ in range(90):
    if rng.random() < 0.5:
        a = AREAS[rng.integers(len(AREAS))]
        reports.append((a[1] + rng.normal() * a[3] * 0.6 / KY, a[2] + rng.normal() * a[3] * 0.6 / KX))
    else:
        while True:
            i = rng.integers(N)
            if rng.random() < (1 - LIGHT[i]) ** 3:
                break
        reports.append((LAT[i] + rng.normal() * 0.15 / KY, LNG[i] + rng.normal() * 0.15 / KX))
REP_SIGMA = 0.35
rep_density = np.zeros(N)
for la, ln in reports:
    rep_density += np.exp(-(dist_km(LAT, LNG, la, ln) / REP_SIGMA) ** 2)

# ------------------------------------------------------------- почасовые факторы
PROF = np.array([.12, .08, .05, .04, .05, .12, .35, .7, .95, .8, .7, .75, .85, .8, .75, .8, .9, 1, .95, .8, .6, .45, .3, .2])
DARK = np.array([1, 1, 1, 1, 1, 1, .7, .3, 0, 0, 0, 0, 0, 0, 0, 0, 0, .4, .85, 1, 1, 1, 1, 1])  # декабрь


def hour_features(h: int) -> pd.DataFrame:
    night = h >= 22 or h < 8  # большинство мест открыто 08:00–22:00
    return pd.DataFrame({
        "light": DARK[h] * LIGHT + (1 - DARK[h]) * 1.0,      # освещённость сейчас (днём — солнце)
        "people": F0 * PROF[h] * 120,                        # чел/ч по анонимному подсчёту камер
        "stop_m": stop_km * 1000,                            # до остановки/метро
        "reports": rep_density,                              # плотность анонимных отметок
        "safe_m": (safe_night_km if night else safe_day_km) * 1000,  # до ОТКРЫТОГО места Call Umida
    })


FEATURES = [
    dict(key="light", name="Освещённость", unit="", desc="в MVP смоделировано; в пилоте — ночные снимки VIIRS и данные о фонарях",
         action="Поставить фонари"),
    dict(key="people", name="Поток людей", unit="чел/ч", desc="в MVP смоделировано; в пилоте — анонимный подсчёт по камерам, без распознавания лиц",
         action="Включить в маршрут патруля"),
    dict(key="stop_m", name="Остановки и метро", unit="м", desc="расстояние до ближайшей остановки",
         action="Патруль у остановки и освещение"),
    dict(key="reports", name="Отметки граждан", unit="", desc="плотность анонимных отметок «здесь страшно»",
         action="Установить камеру"),
    dict(key="safe_m", name="До безопасного места", unit="м", desc="ближайшее ОТКРЫТОЕ место «Call Umida»",
         action="Подключить партнёра «Call Umida»"),
]
FK = [f["key"] for f in FEATURES]


def true_logit(X: pd.DataFrame) -> np.ndarray:
    """Скрытый «истинный» процесс, по которому генерируются синтетические инциденты (нелинейный)."""
    return (-6.6
            + 3.0 * (1 - X["light"]) ** 1.3
            + 1.8 * np.exp(-X["people"] / 22)
            + 0.55 * np.minimum(X["stop_m"] / 1000, 1.6)
            + 1.6 * (1 - np.exp(-0.8 * X["reports"]))
            + 0.7 * np.minimum(X["safe_m"] / 1000, 2.0)
            + 0.8 * (1 - X["light"]) * (X["people"] < 12))


# «Наблюдения»: 30 синтетических ночей/дней на каждую ячейку-час
DAYS = 30
frames, labels = [], []
for h in range(24):
    X = hour_features(h)
    p = 1 / (1 + np.exp(-true_logit(X)))
    for _ in range(DAYS):
        frames.append(X)
        labels.append(rng.random(N) < p)
Xall = pd.concat(frames, ignore_index=True)
yall = np.concatenate(labels).astype(int)
print(f"Набор: {len(Xall):,} строк, доля инцидентов {yall.mean():.3%}")

Xtr, Xte, ytr, yte = train_test_split(Xall, yall, test_size=0.2, random_state=SEED, stratify=yall)
model = lgb.LGBMClassifier(n_estimators=400, learning_rate=0.05, num_leaves=31, min_child_samples=200,
                           subsample=0.8, subsample_freq=1, colsample_bytree=0.9, random_state=SEED, verbose=-1)
model.fit(Xtr, ytr, eval_set=[(Xte, yte)], callbacks=[lgb.early_stopping(30, verbose=False)])
auc = roc_auc_score(yte, model.predict_proba(Xte)[:, 1])
print(f"LightGBM: {model.best_iteration_} деревьев, ROC-AUC на отложенной выборке = {auc:.3f}")

explainer = shap.TreeExplainer(model)
base = float(np.ravel(explainer.expected_value)[-1])

hours, hourly_mean = [], []
rep_x, rep_s = [], []
for h in range(24):
    X = hour_features(h)
    sv = explainer.shap_values(X)
    sv = sv[1] if isinstance(sv, list) else sv
    logit = base + sv.sum(1)
    risk = 1 / (1 + np.exp(-logit))
    # Калибровка в «индекс риска» 0..1 для карты (порядок ячеек сохраняется)
    hourly_mean.append(float(risk.mean()))
    rep_x.append(X["reports"].values)
    rep_s.append(sv[:, FK.index("reports")])
    hours.append(dict(
        h=h,
        logit=np.round(logit, 2).tolist(),
        shap=[np.round(sv[:, k], 2).tolist() for k in range(len(FK))],
        light=np.round(X["light"].values, 2).tolist(),
        people=np.round(X["people"].values).astype(int).tolist(),
        safe_id=(safe_night_id if (h >= 22 or h < 8) else safe_day_id).tolist(),
        safe_m=np.round(X["safe_m"].values).astype(int).tolist(),
    ))

# Наклон SHAP по отметкам — для мгновенного учёта новой отметки на клиенте до переобучения
rx, rs = np.concatenate(rep_x), np.concatenate(rep_s)
m = rx < 2.5
report_slope = float(np.polyfit(rx[m], rs[m], 1)[0])

meta = dict(
    note="ДЕМОНСТРАЦИОННЫЕ (синтетические) данные. Не являются статистикой МВД.",
    bbox=BOX, rows=ROWS, cols=COLS, dlat=DLAT, dlng=DLNG, kx=KX, ky=KY,
    features=FEATURES, base_logit=base, auc=round(auc, 3), n_rows=int(len(Xall)),
    n_trees=int(model.best_iteration_ or model.n_estimators), hourly_mean=hourly_mean,
    report_sigma_km=REP_SIGMA, report_slope=report_slope, dark=DARK.tolist(), seed=SEED,
)
cells = dict(
    lat=np.round(LAT, 5).tolist(), lng=np.round(LNG, 5).tolist(),
    night_light=np.round(LIGHT, 2).tolist(), stop_m=np.round(stop_km * 1000).astype(int).tolist(),
    stop_idx=stop_idx.tolist(), reports=np.round(rep_density, 3).tolist(),
    area=[(AREAS[int(np.argmax([np.exp(-(dist_km(LAT[i], LNG[i], a[1], a[2]) / a[3]) ** 2) for a in AREAS]))][0]
           if park[i] > 0.3 else None) for i in range(N)],
)
OUT.joinpath("meta.json").write_text(json.dumps(meta, ensure_ascii=False))
OUT.joinpath("cells.json").write_text(json.dumps(cells, ensure_ascii=False, separators=(",", ":")))
OUT.joinpath("risk.json").write_text(json.dumps(hours, separators=(",", ":")))
OUT.joinpath("places.json").write_text(json.dumps(dict(
    safe=safe,
    stations=[dict(name=s[0], lat=s[1], lng=s[2]) for s in STATIONS],
    reports=[dict(lat=round(a, 4), lng=round(b, 4)) for a, b in reports],  # округлено: ~10 м, без авторства
), ensure_ascii=False))
print("Экспорт:", ", ".join(f"{p.name} ({p.stat().st_size // 1024} КБ)" for p in sorted(OUT.glob("*.json"))))
