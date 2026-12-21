// Маршрутизация по реальному пешеходному графу улиц OSM (ml/build_streets.py)
import { Heap, isOpen } from './model.js'

export async function loadStreets(D) {
  const s = await fetch(`${import.meta.env.BASE_URL}data/streets.json`).then((r) => r.json())
  const NN = s.lat.length, NE = s.u.length
  const lat = new Float64Array(NN), lng = new Float64Array(NN)
  for (let i = 0; i < NN; i++) { lat[i] = s.lat[i] / 1e5; lng[i] = s.lng[i] / 1e5 }
  // CSR-список смежности: для каждого узла — рёбра
  const deg = new Int32Array(NN + 1)
  for (let e = 0; e < NE; e++) { deg[s.u[e] + 1]++; deg[s.v[e] + 1]++ }
  for (let i = 0; i < NN; i++) deg[i + 1] += deg[i]
  const adj = new Int32Array(2 * NE), fill = deg.slice(0, NN)
  for (let e = 0; e < NE; e++) { adj[fill[s.u[e]]++] = e; adj[fill[s.v[e]]++] = e }
  // Пространственный индекс узлов по ячейкам 250 м
  const bucket = new Map()
  for (let i = 0; i < NN; i++) {
    const c = D.cellAt(lat[i], lng[i]); if (c < 0) continue
    if (!bucket.has(c)) bucket.set(c, []); bucket.get(c).push(i)
  }
  const G = { ...s, NN, NE, lat, lng, off: deg, adj, bucket }
  G.nearest = (p) => {
    const { rows, cols } = D.meta
    const c0 = D.cellAt(p.lat, p.lng); if (c0 < 0) return -1
    const r0 = Math.floor(c0 / cols), q0 = c0 % cols
    let best = -1, bd = Infinity
    for (let ring = 0; ring <= 4 && (best < 0 || ring <= 1); ring++) {
      for (let r = r0 - ring; r <= r0 + ring; r++) for (let q = q0 - ring; q <= q0 + ring; q++) {
        if (r < 0 || q < 0 || r >= rows || q >= cols || (Math.abs(r - r0) !== ring && Math.abs(q - q0) !== ring)) continue
        for (const i of bucket.get(r * cols + q) || []) {
          // предпочитаем настоящие перекрёстки (≥3 улиц), а не тупики дворовых проездов
          const d = D.dkm(p.lat, p.lng, lat[i], lng[i]) + (deg[i + 1] - deg[i] >= 3 ? 0 : 0.05)
          if (d < bd) { bd = d; best = i }
        }
      }
    }
    return best
  }
  G.placeNode = D.places.safe.map((p) => G.nearest(p))
  // точка для поиска по названию улицы — середина самого длинного отрезка
  const best = new Float32Array(s.names.length)
  // название ближайшей улицы с именем (для подписей ячеек и зон)
  G.streetAt = (p) => {
    const n = G.nearest(p); if (n < 0) return ''
    let best = '', bl = 0
    for (let k = G.off[n]; k < G.off[n + 1]; k++) { const e = G.adj[k]; if (s.name[e] >= 0 && s.len[e] > bl) { bl = s.len[e]; best = s.names[s.name[e]] } }
    if (best) return best
    // соседи второго порядка
    for (let k = G.off[n]; k < G.off[n + 1]; k++) { const e = G.adj[k], j = s.u[e] === n ? s.v[e] : s.u[e]; for (let q = G.off[j]; q < G.off[j + 1]; q++) { const f = G.adj[q]; if (s.name[f] >= 0 && s.len[f] > bl) { bl = s.len[f]; best = s.names[s.name[f]] } } }
    if (best) return best
    // иначе — ближайший узел с именованной улицей в этой и соседних ячейках
    const c0 = D.cellAt(p.lat, p.lng), cols = D.meta.cols; let bd = Infinity
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) for (const i of bucket.get(c0 + dr * cols + dc) || []) {
      for (let k = G.off[i]; k < G.off[i + 1]; k++) { const e = G.adj[k]; if (s.name[e] < 0) continue; const d = D.dkm(p.lat, p.lng, lat[i], lng[i]); if (d < bd) { bd = d; best = s.names[s.name[e]] } }
    }
    return best
  }
  G.namePt = new Array(s.names.length)
  for (let e = 0; e < NE; e++) {
    const k = s.name[e]; if (k < 0 || s.len[e] <= best[k]) continue
    best[k] = s.len[e]; G.namePt[k] = { lat: (lat[s.u[e]] + lat[s.v[e]]) / 2, lng: (lng[s.u[e]] + lng[s.v[e]]) / 2 }
  }
  return G
}

const W_RISK = 7 // во сколько раз «опасный» метр дороже безопасного (при индексе риска 1)

export function edgeRisk(G, idx) {
  const r = new Float32Array(G.NE)
  for (let e = 0; e < G.NE; e++) { const cs = G.cells[e]; let s = 0, n = 0; for (const c of cs) if (c >= 0) { s += idx[c]; n++ } r[e] = n ? s / n : 0.5 } // -1 — отрезок у границы сетки
  return r
}

function search(G, risk, src, target, safe) {
  const N = G.NN, g = new Float64Array(N).fill(Infinity), prevE = new Int32Array(N).fill(-1), done = new Uint8Array(N)
  const kx = 111.32 * Math.cos(41.31 * Math.PI / 180) * 1000, ky = 111320
  const h = target < 0 ? () => 0 : (j) => Math.hypot((G.lng[j] - G.lng[target]) * kx, (G.lat[j] - G.lat[target]) * ky)
  const heap = new Heap(); g[src] = 0; heap.push(h(src), src)
  while (heap.size) {
    const [, i] = heap.pop(); if (done[i]) continue; done[i] = 1; if (i === target) break
    for (let k = G.off[i]; k < G.off[i + 1]; k++) {
      const e = G.adj[k], j = G.u[e] === i ? G.v[e] : G.u[e]; if (done[j]) continue
      const r = risk[e], len = G.len[e] * (G.type[e] === 2 ? 1.3 : 1)
      const ng = g[i] + (safe ? len * (1 + W_RISK * r * r) : len)
      if (ng < g[j]) { g[j] = ng; prevE[j] = e; heap.push(ng + h(j), j) }
    }
  }
  return { g, prevE }
}

// Список рёбер пути src → t (в порядке движения), с направлением
function unwind(G, prevE, src, t) {
  const out = []; let j = t
  while (j !== src) { const e = prevE[j]; if (e < 0) return null; const from = G.u[e] === j ? G.v[e] : G.u[e]; out.push({ e, from, to: j }); j = from }
  return out.reverse()
}

function coordsOf(G, steps) {
  const pts = []
  for (const { e, from } of steps) {
    const fwd = G.u[e] === from, gm = G.geom[e], mid = []
    for (let k = 0; k < gm.length; k += 2) mid.push([gm[k + 1] / 1e5, gm[k] / 1e5])
    if (!fwd) mid.reverse()
    const a = [G.lng[from], G.lat[from]], b = fwd ? [G.lng[G.v[e]], G.lat[G.v[e]]] : [G.lng[G.u[e]], G.lat[G.u[e]]]
    if (!pts.length) pts.push(a)
    pts.push(...mid, b)
  }
  return pts
}

function stats(G, risk, steps) {
  let len = 0, rs = 0, mx = 0
  for (const { e } of steps) { len += G.len[e]; rs += G.len[e] * risk[e]; mx = Math.max(mx, risk[e]) }
  return { len: len / 1000, avg: len ? rs / len : 0, max: mx }
}

export function planStreetRoutes(G, D, idx, A, B, h) {
  const a = G.nearest(A), b = G.nearest(B)
  if (a < 0 || b < 0 || a === b) return null
  const risk = edgeRisk(G, idx)
  const sq = search(G, risk, a, b, false)
  const qSteps = unwind(G, sq.prevE, a, b); if (!qSteps) return null
  const fa = search(G, risk, a, -1, true), fb = search(G, risk, b, -1, true)
  const Q = stats(G, risk, qSteps)
  // Лучшее открытое место «Call Umida», через которое пройти (без большого крюка)
  let via = -1, best = Infinity
  D.places.safe.forEach((p, k) => {
    const n = G.placeNode[k]; if (n < 0 || !isOpen(p, h)) return
    const c = fa.g[n] + fb.g[n]; if (c < best) { best = c; via = k }
  })
  let sSteps = unwind(G, fb.prevE, b, a) // запасной вариант: безопасный путь без обязательного места
  sSteps = sSteps ? reverseSteps(G, sSteps) : qSteps
  if (via >= 0) {
    const n = G.placeNode[via]
    const s1 = unwind(G, fa.prevE, a, n), s2 = unwind(G, fb.prevE, b, n)
    if (s1 && s2) {
      const cand = s1.concat(reverseSteps(G, s2))
      const S0 = stats(G, risk, sSteps), S1 = stats(G, risk, cand)
      if (S1.len <= Math.max(S0.len * 1.35, S0.len + 0.4)) sSteps = cand; else via = -1
    }
  }
  const S = stats(G, risk, sSteps)
  const sc = coordsOf(G, sSteps), qc = coordsOf(G, qSteps)
  // подводки от точек A/B до ближайшего перекрёстка
  sc.unshift([A.lng, A.lat]); sc.push([B.lng, B.lat]); qc.unshift([A.lng, A.lat]); qc.push([B.lng, B.lat])
  const along = new Set()
  D.places.safe.forEach((p, k) => {
    if (!isOpen(p, h)) return
    for (let i = 0; i < sc.length; i += 2) if (D.dkm(p.lat, p.lng, sc[i][1], sc[i][0]) < 0.12) { along.add(k); break }
  })
  if (via >= 0) along.add(via)
  return { S, Q, via, along, coords: { safe: sc, short: qc }, steps: sSteps, risk }
}

function reverseSteps(G, steps) {
  return steps.slice().reverse().map(({ e, from, to }) => ({ e, from: to, to: from }))
}

// ------------------------------------------------- Пошаговые подсказки
const bearing = (a, b) => (Math.atan2((b[0] - a[0]) * Math.cos(41.31 * Math.PI / 180), b[1] - a[1]) * 180) / Math.PI // азимут: от севера по часовой

export function instructions(G, route, lang, placeLabel, via) {
  const UNNAMED = lang === 'uz'
    ? ['nomsiz ko\'cha', 'piyodalar yo\'lagi', 'zinapoya', 'ichki yo\'l']
    : ['улица без названия', 'пешеходная дорожка', 'лестница', 'внутриквартальный проезд']
  const steps = route.steps
  // группы подряд идущих рёбер с одним названием
  const groups = []
  for (const s of steps) {
    const key = G.name[s.e] >= 0 ? 'n' + G.name[s.e] : 't' + G.type[s.e]
    const coords = coordsOf(G, [s])
    const last = groups[groups.length - 1]
    if (last && last.key === key) { last.len += G.len[s.e]; last.coords.push(...coords.slice(1)) }
    else groups.push({ key, label: G.name[s.e] >= 0 ? G.names[G.name[s.e]] : UNNAMED[G.type[s.e]], len: G.len[s.e], coords })
  }
  // сливаем короткие кусочки (< 45 м) с предыдущим участком, затем одинаковые соседние участки
  const absorb = (k) => { groups[k - 1].len += groups[k].len; groups[k - 1].coords.push(...groups[k].coords.slice(1)); groups.splice(k, 1) }
  for (let k = groups.length - 1; k >= 1; k--) if (groups[k].len < 45 && (k < groups.length - 1 || groups[k].len < 15)) absorb(k)
  if (groups.length > 1 && groups[0].len < 25) { groups[1].len += groups[0].len; groups[1].coords.unshift(...groups[0].coords.slice(0, -1)); groups.shift() }
  for (let k = groups.length - 1; k >= 1; k--) if (groups[k].key === groups[k - 1].key || groups[k].label.replace(/[ие]/g, '') === groups[k - 1].label.replace(/[ие]/g, '')) absorb(k)
  const T = lang === 'uz'
    ? { start: 'Yo\'lga chiqing', straight: 'To\'g\'riga davom eting', right: 'O\'ngga buriling', left: 'Chapga buriling', sright: 'Biroz o\'ngga', sleft: 'Biroz chapga', back: 'Orqaga qayting', arrive: 'Siz manzildasiz', pass: 'Yo\'lda «Call Umida» joyi' }
    : { start: 'Начните движение', straight: 'Продолжайте прямо', right: 'Поверните направо', left: 'Поверните налево', sright: 'Держитесь правее', sleft: 'Держитесь левее', back: 'Развернитесь', arrive: 'Вы на месте', pass: 'По пути — место «Call Umida»' }
  const out = []
  let dist = 0
  groups.forEach((g, k) => {
    let turn = 'start', icon = '↑'
    if (k > 0) {
      const p = groups[k - 1].coords, c = g.coords
      const b1 = bearing(p[Math.max(0, p.length - 2)], p[p.length - 1]), b2 = bearing(c[0], c[Math.min(1, c.length - 1)])
      let d = b2 - b1; while (d > 180) d -= 360; while (d < -180) d += 360
      const ad = Math.abs(d)
      if (ad < 25) { turn = 'straight'; icon = '↑' } else if (ad < 60) { turn = d > 0 ? 'sright' : 'sleft'; icon = d > 0 ? '↗' : '↖' } else if (ad < 150) { turn = d > 0 ? 'right' : 'left'; icon = d > 0 ? '→' : '←' } else { turn = 'back'; icon = '↩' }
    }
    out.push({ icon, text: T[turn], street: g.label, len: g.len, at: dist, lng: g.coords[0][0], lat: g.coords[0][1] })
    dist += g.len
  })
  if (via) {
    // точка ближе всего к месту «Call Umida»
    let at = 0, acc = 0, bd = Infinity
    for (const g of groups) { for (let i = 0; i < g.coords.length - 1; i++) { const c = g.coords[i]; const dd = Math.hypot((c[0] - via.lng) * 0.75, c[1] - via.lat); if (dd < bd) { bd = dd; at = acc } } acc += g.len }
    const k = out.findIndex((s) => s.at > at)
    out.splice(k < 0 ? out.length : k, 0, { icon: '🛡', text: T.pass, street: placeLabel(via), len: 0, at, lat: via.lat, lng: via.lng, place: true })
  }
  out.push({ icon: '🏁', text: T.arrive, street: '', len: 0, at: dist, arrive: true })
  return out
}

// Точка на ломаной по пройденному расстоянию (м) и обратная проекция
export function measure(coords) {
  const kx = 111320 * Math.cos(41.31 * Math.PI / 180), cum = [0]
  for (let i = 1; i < coords.length; i++) cum.push(cum[i - 1] + Math.hypot((coords[i][0] - coords[i - 1][0]) * kx, (coords[i][1] - coords[i - 1][1]) * 111320))
  const total = cum[cum.length - 1]
  const at = (m) => {
    m = Math.max(0, Math.min(total, m))
    let i = 1; while (i < cum.length - 1 && cum[i] < m) i++
    const t = (m - cum[i - 1]) / (cum[i] - cum[i - 1] || 1)
    return { lng: coords[i - 1][0] + (coords[i][0] - coords[i - 1][0]) * t, lat: coords[i - 1][1] + (coords[i][1] - coords[i - 1][1]) * t }
  }
  const project = (p) => {
    let best = Infinity, bm = 0
    for (let i = 1; i < coords.length; i++) {
      const ax = coords[i - 1][0] * kx, ay = coords[i - 1][1] * 111320, bx = coords[i][0] * kx, by = coords[i][1] * 111320
      const px = p.lng * kx, py = p.lat * 111320, dx = bx - ax, dy = by - ay
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)))
      const d = Math.hypot(ax + t * dx - px, ay + t * dy - py)
      if (d < best) { best = d; bm = cum[i - 1] + t * (cum[i] - cum[i - 1]) }
    }
    return { m: bm, off: best }
  }
  return { total, at, project }
}
