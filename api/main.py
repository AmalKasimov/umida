"""
Umida API — заготовка на FastAPI.

Отдаёт те же данные, что фронтенд берёт из статических JSON (web/public/data),
и принимает анонимные отметки «здесь страшно». В пилоте сюда подключаются:
- поток людей с камер «Безопасный город» (только агрегированное число, без лиц);
- переобучение модели по расписанию (ml/pipeline.py);
- Virtual-SOS / Telegram-бот для уведомлений близким.

Запуск:  uvicorn api.main:app --reload   (из корня репозитория)
"""
from __future__ import annotations

import hashlib
import json
import math
import os
import time
from collections import defaultdict, deque
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

DATA = Path(__file__).resolve().parent.parent / "web" / "public" / "data"
meta = json.loads((DATA / "meta.json").read_text())
cells = json.loads((DATA / "cells.json").read_text())
risk = json.loads((DATA / "risk.json").read_text())
places = json.loads((DATA / "places.json").read_text())
FEATURES = [f["key"] for f in meta["features"]]
N = len(cells["lat"])

# В продакшене документацию можно выключить: UMIDA_DOCS=0
_docs = os.environ.get("UMIDA_DOCS", "1") != "0"
app = FastAPI(title="Umida API", version="0.1.0", docs_url="/docs" if _docs else None,
              redoc_url=None, openapi_url="/openapi.json" if _docs else None,
              description="Прогноз риска уличного домогательства по ячейкам 250 м (демо-данные).")
# CORS: только сайт проекта и локальная разработка (переопределяется UMIDA_ORIGINS через запятую)
ORIGINS = os.environ.get("UMIDA_ORIGINS", "https://amalkasimov.github.io,http://localhost:5173").split(",")
app.add_middleware(CORSMiddleware, allow_origins=ORIGINS, allow_methods=["GET", "POST"], allow_headers=["Content-Type"])


@app.exception_handler(RequestValidationError)
async def invalid_input(_: Request, exc: RequestValidationError):
    """422 без эха присланных значений: NaN и ∞ нельзя записать в JSON, стандартный ответ падал с ошибкой 500."""
    return JSONResponse({"detail": [{"loc": list(e["loc"]), "msg": e["msg"], "type": e["type"]} for e in exc.errors()]},
                        status_code=422)


# Лимит запросов: скользящее окно 60 с. IP не хранится — только его солёный хеш и только в памяти на 60 с.
# За прокси (nginx/Cloudflare) запускать: uvicorn api.main:app --proxy-headers --forwarded-allow-ips=<IP прокси>,
# тогда request.client.host — настоящий адрес клиента, а не прокси.
LIMITS = {"POST": 10, "GET": 120}
WINDOW = 60.0
SALT = os.urandom(16)
_hits: dict[tuple[str, str], deque] = defaultdict(deque)
_last_sweep = 0.0


@app.middleware("http")
async def rate_limit_and_headers(request: Request, call_next):
    global _last_sweep
    ip = request.client.host if request.client else "?"
    key = (hashlib.sha256(SALT + ip.encode()).hexdigest()[:16], request.method)
    now, q = time.monotonic(), _hits[key]
    while q and now - q[0] > WINDOW:
        q.popleft()
    if now - _last_sweep > WINDOW:  # раз в минуту удаляем хеши адресов, от которых давно нет запросов
        _last_sweep = now
        for k in [k for k, v in _hits.items() if not v or now - v[-1] > WINDOW]:
            del _hits[k]
        q = _hits[key]
    limit = LIMITS.get(request.method, 60)
    if len(q) >= limit:
        resp = JSONResponse({"detail": "Слишком много запросов, попробуйте через минуту"}, status_code=429,
                            headers={"Retry-After": str(int(WINDOW - (now - q[0])) + 1)})
        origin = request.headers.get("origin")
        if origin in ORIGINS:  # чтобы браузер увидел 429, а не ошибку CORS
            resp.headers["Access-Control-Allow-Origin"] = origin
            resp.headers["Vary"] = "Origin"
    else:
        q.append(now)
        resp = await call_next(request)
    resp.headers["X-Content-Type-Options"] = "nosniff"
    resp.headers["X-Frame-Options"] = "DENY"
    resp.headers["Referrer-Policy"] = "no-referrer"
    resp.headers["Cache-Control"] = "no-store"
    resp.headers["X-RateLimit-Limit"] = str(limit)
    resp.headers["X-RateLimit-Remaining"] = str(max(0, limit - len(q)))
    return resp

# Анонимные отметки хранятся только как координата ячейки и час — без IP, ID устройства и т.п.
REPORTS: deque = deque(maxlen=100_000)  # в памяти — не больше 100 тыс. последних отметок


def cell_at(lat: float, lng: float) -> int:
    b = meta["bbox"]
    r = math.floor((lat - b["s"]) / meta["dlat"])
    c = math.floor((lng - b["w"]) / meta["dlng"])
    if r < 0 or c < 0 or r >= meta["rows"] or c >= meta["cols"]:
        raise HTTPException(404, "Точка вне зоны покрытия (Ташкент)")
    return r * meta["cols"] + c


def sigmoid(z: float) -> float:
    return 1 / (1 + math.exp(-z))


@app.get("/health")
def health():
    return {"status": "ok", "cells": N, "auc": meta["auc"], "note": meta["note"]}


@app.get("/risk")
def risk_map(hour: int = Query(ge=0, le=23)):
    """Вероятность инцидента для всех ячеек на заданный час."""
    hr = risk[hour]
    return {"hour": hour, "cells": N, "probability": [round(sigmoid(z), 4) for z in hr["logit"]]}


@app.get("/cell")
def explain_cell(lat: float = Query(ge=41.0, le=41.6), lng: float = Query(ge=69.0, le=69.6), hour: int = Query(ge=0, le=23)):
    """Прогноз и SHAP-объяснение для ячейки, в которую попадает точка."""
    i = cell_at(lat, lng)
    hr = risk[hour]
    return {
        "cell": i, "hour": hour,
        "probability": round(sigmoid(hr["logit"][i]), 4),
        "base_logit": meta["base_logit"],
        "shap": {k: hr["shap"][j][i] for j, k in enumerate(FEATURES)},
        "nearest_open_safe_place": places["safe"][hr["safe_id"][i]],
    }


@app.get("/police/top")
def police_top(hour: int = Query(ge=0, le=23), limit: int = Query(10, ge=1, le=50)):
    """Топ зон риска для патрулирования и главная причина (по SHAP)."""
    hr = risk[hour]
    order = sorted(range(N), key=lambda i: hr["logit"][i], reverse=True)[:limit * 8]
    out: list[dict] = []
    for i in order:
        if all(math.hypot((cells["lat"][i] - cells["lat"][z["cell"]]) * meta["ky"],
                          (cells["lng"][i] - cells["lng"][z["cell"]]) * meta["kx"]) > 0.9 for z in out):
            top = max(range(len(FEATURES)), key=lambda j: hr["shap"][j][i])
            out.append({"cell": i, "lat": cells["lat"][i], "lng": cells["lng"][i],
                        "probability": round(sigmoid(hr["logit"][i]), 4),
                        "main_factor": FEATURES[top], "action": meta["features"][top]["action"]})
        if len(out) >= limit:
            break
    return out


class Report(BaseModel):
    lat: float = Field(ge=41.0, le=41.6)
    lng: float = Field(ge=69.0, le=69.6)


@app.post("/reports", status_code=201)
def add_report(r: Report):
    """Анонимная отметка «здесь страшно». Сохраняется только ячейка и час."""
    i = cell_at(r.lat, r.lng)
    REPORTS.append({"cell": i, "hour": time.localtime().tm_hour})
    return {"accepted": True, "cell": i, "total": len(REPORTS)}


@app.post("/sos")
def sos():
    """Заготовка: в пилоте — отправка близким через Telegram-бота / Virtual-SOS."""
    raise HTTPException(501, "В MVP уведомление имитируется на клиенте")
