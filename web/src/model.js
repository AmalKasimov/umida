// Данные модели (экспорт из ml/pipeline.py), расчёт риска по часу и маршрутизация
export const sigmoid = (z) => 1 / (1 + Math.exp(-z))

export async function loadData() {
  const base = import.meta.env.BASE_URL
  const [meta, cells, risk, places] = await Promise.all(
    ['meta', 'cells', 'risk', 'places'].map((n) => fetch(`${base}data/${n}.json`).then((r) => { if (!r.ok) throw new Error(`${n}: ${r.status}`); return r.json() })),
  )
  const N = cells.lat.length
  // Индекс риска 0..1 = процентиль лог-шанса среди всех ячеек и часов
  const all = new Float64Array(24 * N)
  risk.forEach((hr, h) => hr.logit.forEach((z, i) => (all[h * N + i] = z)))
  all.sort()
  const D = { meta, cells, risk, places, N, sorted: all }
  D.dkm = (a, b, c, d) => Math.hypot((d - b) * meta.kx, (c - a) * meta.ky)
  D.cellAt = (lat, lng) => {
    const r = Math.floor((lat - meta.bbox.s) / meta.dlat), c = Math.floor((lng - meta.bbox.w) / meta.dlng)
    return r < 0 || c < 0 || r >= meta.rows || c >= meta.cols ? -1 : r * meta.cols + c
  }
  D.placeCell = places.safe.map((p) => D.cellAt(p.lat, p.lng))
  return D
}

export function toIndex(D, z) {
  const a = D.sorted
  let lo = 0, hi = a.length
  while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < z) lo = m + 1; else hi = m }
  return lo / a.length
}

// p.closed / p.from / p.to задаёт партнёр в своём кабинете (Guard.jsx → applyPartners)
export const isOpen = (p, h) => {
  if (p.closed) return false
  if (p.h24) return true
  const a = p.from ?? 8, b = (p.to ?? 22) % 24
  return a < b ? h >= a && h < b : h >= a || h < b // часы через полночь: 18:00–02:00
}

// Поправка логита от новых анонимных отметок (до переобучения модели)
export function reportDelta(D, userReports) {
  const d = new Float32Array(D.N)
  if (!userReports.length) return d
  const { lat, lng, reports } = D.cells, s = D.meta.report_sigma_km, k = D.meta.report_slope
  for (let i = 0; i < D.N; i++) {
    let add = 0
    for (const r of userReports) { const x = D.dkm(lat[i], lng[i], r.lat, r.lng); if (x < 1.2) add += Math.exp(-((x / s) ** 2)) }
    if (add) {
      // насыщение: чем больше уже отметок в ячейке, тем меньше эффект новой
      const before = reports[i], after = Math.min(before + add, 2.5)
      d[i] = k * Math.max(0, after - Math.min(before, 2.5))
    }
  }
  return d
}

export function hourView(D, h, delta) {
  const hr = D.risk[h], N = D.N
  const z = new Float32Array(N), idx = new Float32Array(N)
  let sum = 0
  for (let i = 0; i < N; i++) { z[i] = hr.logit[i] + delta[i]; idx[i] = toIndex(D, z[i]); sum += idx[i] }
  const shapMean = hr.shap.map((arr) => arr.reduce((a, b) => a + b, 0) / N)
  return { h, z, idx, avg: sum / N, shapMean }
}

export function hourlyMeans(D, delta) {
  const out = []
  for (let h = 0; h < 24; h++) {
    let s = 0; const L = D.risk[h].logit
    for (let i = 0; i < D.N; i++) s += toIndex(D, L[i] + delta[i])
    out.push(s / D.N)
  }
  return out
}

// ---------------------------------------------------------------- маршруты
const step = (dr, dc) => (dr && dc ? 0.3536 : 0.25)

export class Heap {
  constructor() { this.a = [] }
  get size() { return this.a.length }
  push(f, i) {
    const a = this.a; a.push([f, i]); let k = a.length - 1
    while (k > 0) { const p = (k - 1) >> 1; if (a[p][0] <= a[k][0]) break; [a[p], a[k]] = [a[k], a[p]]; k = p }
  }
  pop() {
    const a = this.a, top = a[0], last = a.pop()
    if (a.length) {
      a[0] = last; let k = 0
      for (;;) {
        const l = 2 * k + 1, r = l + 1; let m = k
        if (l < a.length && a[l][0] < a[m][0]) m = l
        if (r < a.length && a[r][0] < a[m][0]) m = r
        if (m === k) break; [a[m], a[k]] = [a[k], a[m]]; k = m
      }
    }
    return top
  }
}

const W_RISK = 9 // насколько метр «опасной» улицы дороже метра безопасной
const edgeCost = (risk, i, j, len, safe) => { const r = (risk[i] + risk[j]) / 2; return len * (safe ? 1 + W_RISK * r * r : 1) }

// Дейкстра (target=-1 — по всему графу) / A* (с целью)
function search(D, risk, src, target, safe) {
  const { rows, cols } = D.meta, N = D.N
  const g = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), done = new Uint8Array(N)
  const h = (j) => (target < 0 ? 0 : D.dkm(D.cells.lat[j], D.cells.lng[j], D.cells.lat[target], D.cells.lng[target]))
  const heap = new Heap(); g[src] = 0; heap.push(h(src), src)
  while (heap.size) {
    const [, i] = heap.pop(); if (done[i]) continue; done[i] = 1; if (i === target) break
    const r0 = Math.floor(i / cols), c0 = i % cols
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue
      const r = r0 + dr, c = c0 + dc; if (r < 0 || c < 0 || r >= rows || c >= cols) continue
      const j = r * cols + c; if (done[j]) continue
      const ng = g[i] + edgeCost(risk, i, j, step(dr, dc), safe)
      if (ng < g[j]) { g[j] = ng; prev[j] = i; heap.push(ng + h(j), j) }
    }
  }
  return { g, prev }
}
const unwind = (prev, t) => { const p = []; for (let k = t; k !== -1; k = prev[k]) p.push(k); return p.reverse() }

function stats(D, risk, path) {
  const { cols } = D.meta
  let len = 0, rs = 0, mx = risk[path[0]]
  for (let k = 1; k < path.length; k++) {
    const a = path[k - 1], b = path[k]
    const l = step(Math.floor(a / cols) !== Math.floor(b / cols), a % cols !== b % cols)
    len += l; rs += l * (risk[a] + risk[b]) / 2; mx = Math.max(mx, risk[b])
  }
  return { path, len, avg: len ? rs / len : risk[path[0]], max: mx }
}

// Кратчайший путь и безопасный путь ЧЕРЕЗ открытое место «Call Umida»
export function planRoutes(D, risk, a, b, h) {
  const short = search(D, risk, a, b, false)
  const Q = stats(D, risk, unwind(short.prev, b))
  const fromA = search(D, risk, a, -1, true), fromB = search(D, risk, b, -1, true)
  let best = -1, bestCost = Infinity
  D.places.safe.forEach((p, k) => {
    const c = D.placeCell[k]; if (c < 0 || !isOpen(p, h)) return
    const cost = fromA.g[c] + fromB.g[c]
    if (cost < bestCost) { bestCost = cost; best = k }
  })
  let path
  if (best >= 0) {
    const c = D.placeCell[best]
    path = unwind(fromA.prev, c).concat(unwind(fromB.prev, c).reverse().slice(1))
  } else path = unwind(fromA.prev, b)
  const S = stats(D, risk, path)
  // открытые места рядом с безопасным маршрутом
  const along = new Set()
  D.places.safe.forEach((p, k) => {
    if (!isOpen(p, h)) return
    for (const i of path) if (D.dkm(p.lat, p.lng, D.cells.lat[i], D.cells.lng[i]) < 0.22) { along.add(k); break }
  })
  if (best >= 0) along.add(best)
  return { S, Q, via: best, along }
}

export function chaikin(pts, it = 2) {
  for (let n = 0; n < it; n++) {
    const o = [pts[0]]
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k], b = pts[k + 1]
      o.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]], [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]])
    }
    o.push(pts[pts.length - 1]); pts = o
  }
  return pts
}

// [lng, lat] для MapLibre; via — точка места «Call Umida», которую путь обязан пройти
export function pathCoords(D, path, A, B, via) {
  const pts = path.map((i) => [D.cells.lng[i], D.cells.lat[i]])
  pts[0] = [A.lng, A.lat]; pts[pts.length - 1] = [B.lng, B.lat]
  if (via) {
    const vc = D.cellAt(via.lat, via.lng), k = path.indexOf(vc)
    if (k > 0 && k < pts.length - 1) pts[k] = [via.lng, via.lat]
  }
  return chaikin(pts, 2)
}

export const levelOf = (v) => (v < 0.4 ? 0 : v < 0.7 ? 1 : v < 0.88 ? 2 : 3)
export const LEVEL_COLORS = ['#1f9d63', '#c78f00', '#e0701c', '#d7263d']
