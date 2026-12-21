"""
Пешеходный граф улиц Ташкента из OpenStreetMap → web/public/data/streets.json

Узлы — только перекрёстки и концы улиц; между ними рёбра с упрощённой геометрией,
длиной в метрах, названием улицы и списком ячеек сетки 250 м, через которые ребро проходит
(по ним фронтенд берёт прогноз риска на нужный час и строит маршрут A* с весом риска).

Запуск:  python ml/build_streets.py [путь_к_кэшу_overpass.json]
Данные © участники OpenStreetMap, лицензия ODbL.
"""
from __future__ import annotations

import json
import math
import sys
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "web" / "public" / "data"
meta = json.loads((OUT / "meta.json").read_text())
B = meta["bbox"]
KX, KY = meta["kx"], meta["ky"]  # км на градус

QUERY = f"""[out:json][timeout:240];
way["highway"~"^(trunk|trunk_link|primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|unclassified|residential|living_street|pedestrian|footway|path|steps|service|corridor)$"]
   ["access"!~"^(private|no)$"]["foot"!~"^no$"]["service"!~"^(parking_aisle|driveway)$"]
   ({B['s']},{B['w']},{B['n']},{B['e']});
(._;>;);out qt;"""


def load_osm() -> dict:
    if len(sys.argv) > 1 and Path(sys.argv[1]).exists():
        return json.loads(Path(sys.argv[1]).read_text())
    req = urllib.request.Request("https://overpass-api.de/api/interpreter",
                                 data=urllib.parse.urlencode({"data": QUERY}).encode(),
                                 headers={"User-Agent": "umida-mvp/1.0"})
    return json.loads(urllib.request.urlopen(req, timeout=300).read())


osm = load_osm()
nodes = {e["id"]: (e["lat"], e["lon"]) for e in osm["elements"] if e["type"] == "node"}
ways = [e for e in osm["elements"] if e["type"] == "way"]
print(f"OSM: {len(nodes):,} точек, {len(ways):,} линий")

use = defaultdict(int)
for w in ways:
    for k, n in enumerate(w["nodes"]):
        use[n] += 2 if k in (0, len(w["nodes"]) - 1) else 1
is_junction = lambda n: use[n] >= 2  # noqa: E731

TYPE = {"footway": 1, "path": 1, "pedestrian": 1, "steps": 2, "corridor": 1, "living_street": 3, "service": 3}
names: list[str] = []
name_idx: dict[str, int] = {}


def nm(tags: dict) -> int:
    n = tags.get("name:ru") or tags.get("name") or tags.get("name:uz")
    if not n:
        return -1
    if n not in name_idx:
        name_idx[n] = len(names)
        names.append(n)
    return name_idx[n]


def dist_m(a, b):
    return 1000 * math.hypot((b[1] - a[1]) * KX, (b[0] - a[0]) * KY)


def rdp(pts, eps=4.0):
    if len(pts) < 3:
        return pts
    a, b = pts[0], pts[-1]
    ax, ay, bx, by = a[1] * KX * 1000, a[0] * KY * 1000, b[1] * KX * 1000, b[0] * KY * 1000
    L = math.hypot(bx - ax, by - ay) or 1e-9
    dmax, imax = 0.0, 0
    for i in range(1, len(pts) - 1):
        px, py = pts[i][1] * KX * 1000, pts[i][0] * KY * 1000
        d = abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / L
        if d > dmax:
            dmax, imax = d, i
    if dmax <= eps:
        return [a, b]
    return rdp(pts[: imax + 1], eps)[:-1] + rdp(pts[imax:], eps)


def cell_of(p):
    r = math.floor((p[0] - B["s"]) / meta["dlat"])
    c = math.floor((p[1] - B["w"]) / meta["dlng"])
    if r < 0 or c < 0 or r >= meta["rows"] or c >= meta["cols"]:
        return -1
    return r * meta["cols"] + c


edges = []  # (u_osm, v_osm, geom, length, name, type)
for w in ways:
    ns = [n for n in w["nodes"] if n in nodes]
    tags = w.get("tags", {})
    ni, ty = nm(tags), TYPE.get(tags.get("highway", ""), 0)
    seg = [ns[0]]
    for n in ns[1:]:
        seg.append(n)
        if is_junction(n) or n == ns[-1]:
            if len(seg) >= 2 and seg[0] != seg[-1]:
                geom = [nodes[x] for x in seg]
                length = sum(dist_m(geom[i], geom[i + 1]) for i in range(len(geom) - 1))
                if length > 0.5:
                    edges.append((seg[0], seg[-1], geom, length, ni, ty))
            seg = [n]

# Крупнейшая связная компонента
adj = defaultdict(list)
for k, (u, v, *_r) in enumerate(edges):
    adj[u].append(v)
    adj[v].append(u)
seen, best = set(), set()
for s in adj:
    if s in seen:
        continue
    comp, stack = {s}, [s]
    seen.add(s)
    while stack:
        x = stack.pop()
        for y in adj[x]:
            if y not in seen:
                seen.add(y)
                comp.add(y)
                stack.append(y)
    if len(comp) > len(best):
        best = comp
edges = [e for e in edges if e[0] in best]

node_ids: dict[int, int] = {}
N_lat, N_lng = [], []


def nid(o):
    if o not in node_ids:
        node_ids[o] = len(N_lat)
        N_lat.append(round(nodes[o][0] * 1e5))
        N_lng.append(round(nodes[o][1] * 1e5))
    return node_ids[o]


E_u, E_v, E_len, E_name, E_type, E_geom, E_cells = [], [], [], [], [], [], []
for u, v, geom, length, ni, ty in edges:
    E_u.append(nid(u))
    E_v.append(nid(v))
    E_len.append(round(length, 1))
    E_name.append(ni)
    E_type.append(ty)
    g = rdp(geom)
    E_geom.append([x for p in g[1:-1] for x in (round(p[0] * 1e5), round(p[1] * 1e5))])
    cs = []
    # ячейки вдоль ребра (каждые ~40 м)
    for i in range(len(geom) - 1):
        a, b = geom[i], geom[i + 1]
        steps = max(1, int(dist_m(a, b) / 40))
        for t in range(steps + 1):
            p = (a[0] + (b[0] - a[0]) * t / steps, a[1] + (b[1] - a[1]) * t / steps)
            c = cell_of(p)
            if c >= 0 and (not cs or cs[-1] != c) and c not in cs:
                cs.append(c)
    E_cells.append(cs or [cell_of(geom[0])])

out = dict(note="© OpenStreetMap contributors, ODbL", names=names,
           lat=N_lat, lng=N_lng, u=E_u, v=E_v, len=E_len, name=E_name, type=E_type, geom=E_geom, cells=E_cells)
p = OUT / "streets.json"
p.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
print(f"Граф: {len(N_lat):,} перекрёстков, {len(E_u):,} отрезков улиц, {len(names):,} названий → {p.stat().st_size // 1024} КБ")
