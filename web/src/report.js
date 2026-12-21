// Ежемесячный отчёт для хокимията: где ставить фонари и камеры, где нужны патрули и партнёры.
// Считается на устройстве по прогнозу на ночные часы (20:00–05:00), открывается как страница для печати в PDF.
import { toIndex } from './model.js'

const NIGHT = [20, 21, 22, 23, 0, 1, 2, 3, 4, 5]
const GROUPS = [
  { id: 'light', keys: ['light'] },
  { id: 'reports', keys: ['reports'] },
  { id: 'patrol', keys: ['people', 'stop_m'] },
  { id: 'safe_m', keys: ['safe_m'] },
]
const R = {
  ru: {
    title: 'Отчёт для хокимията', sub: 'Где поставить фонари и камеры, где нужны патрули и партнёры «Call Umida»',
    period: 'Период', basis: 'Основа: прогноз риска на ночные часы 20:00–05:00, сетка 250 м, {n} ячеек.',
    k1: 'средний ночной индекс риска', k2: 'ячеек 250 м с высоким риском (≥ 80)', k3: 'анонимных отметок жителей (в MVP — демо)',
    light: 'Фонари: зоны, где главный фактор — темнота', reports: 'Камеры: зоны с отметками жителей',
    patrol: 'Патрули: безлюдные места и остановки', safe_m: 'Партнёры «Call Umida»: далеко до открытого безопасного места',
    cols: ['#', 'Зона', 'Улица', 'Индекс', 'Вклад фактора', 'Карта'], none: 'Нет зон в этом разделе.',
    cats: 'Отметки жителей по типам', hourly: 'Средний риск по часам',
    foot: 'Только агрегированные анонимные данные по сетке 250 м. Без персональных данных и распознавания лиц. В MVP модель обучена на синтетических данных — цифры демонстрационные.',
    print: 'Сохранить как PDF', made: 'Umida · общественная безопасность',
  },
  uz: {
    title: 'Hokimiyat uchun hisobot', sub: "Chiroq va kamera qayerga kerak, patrul va «Call Umida» hamkorlari qayerda zarur",
    period: 'Davr', basis: "Asos: tungi soatlar 20:00–05:00 uchun xavf prognozi, 250 m to'r, {n} katak.",
    k1: "tungi o'rtacha xavf indeksi", k2: 'yuqori xavfli 250 m kataklar (≥ 80)', k3: 'aholining anonim belgilari (MVPda — demo)',
    light: "Chiroqlar: asosiy omil — qorong'ilik", reports: 'Kameralar: aholi belgilagan zonalar',
    patrol: "Patrullar: odamsiz joylar va bekatlar", safe_m: "«Call Umida» hamkorlari: ochiq xavfsiz joy uzoq",
    cols: ['#', 'Zona', "Ko'cha", 'Indeks', 'Omil hissasi', 'Xarita'], none: "Bu bo'limda zona yo'q.",
    cats: "Aholi belgilari turlari bo'yicha", hourly: "Soatlar bo'yicha o'rtacha xavf",
    foot: "Faqat 250 m to'r bo'yicha umumlashtirilgan anonim ma'lumotlar. Shaxsiy ma'lumotlar va yuzni tanish yo'q. MVPda model sintetik ma'lumotlarda o'qitilgan — raqamlar namoyish uchun.",
    print: 'PDF sifatida saqlash', made: 'Umida · jamoat xavfsizligi',
  },
}
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

export function buildReport({ D, delta, lang, ft, cats, userReports, hourly, zoneName, streetOf }) {
  const r = R[lang] || R.ru, N = D.N, keys = D.meta.features.map((f) => f.key)
  const idx = new Float32Array(N), shap = keys.map(() => new Float32Array(N))
  for (const h of NIGHT) {
    const hr = D.risk[h]
    for (let i = 0; i < N; i++) {
      idx[i] += toIndex(D, hr.logit[i] + delta[i]) / NIGHT.length
      for (let j = 0; j < keys.length; j++) shap[j][i] += (hr.shap[j][i] + (keys[j] === 'reports' ? delta[i] : 0)) / NIGHT.length
    }
  }
  let avg = 0, high = 0
  for (let i = 0; i < N; i++) { avg += idx[i] / N; if (idx[i] >= 0.8) high++ }
  // Для каждого раздела — свои 10 зон: самый большой вклад этого фактора среди зон с индексом ≥ 60
  const byGroup = {}
  for (const G of GROUPS) {
    const js = G.keys.map((k) => keys.indexOf(k))
    const cand = []
    for (let i = 0; i < N; i++) {
      if (idx[i] < 0.6) continue
      let bj = js[0]; for (const j of js) if (shap[j][i] > shap[bj][i]) bj = j
      if (shap[bj][i] > 0.15) cand.push({ i, k: keys[bj], v: shap[bj][i] })
    }
    cand.sort((a, b) => b.v - a.v)
    const out = []
    for (const z of cand) {
      if (out.length >= 10) break
      if (out.some((o) => D.dkm(D.cells.lat[o.i], D.cells.lng[o.i], D.cells.lat[z.i], D.cells.lng[z.i]) < 0.6)) continue
      out.push(z)
    }
    byGroup[G.id] = out
  }
  const picked = Object.values(byGroup).flat()
  const now = new Date(Date.now() + 5 * 3600e3)
  const MONTHS = lang === 'uz' ? ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'] : ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь']
  const month = `${MONTHS[now.getUTCMonth()]} ${now.getUTCFullYear()}`
  const table = (gid) => {
    const rows = byGroup[gid]
    if (!rows.length) return `<p class="none">${r.none}</p>`
    const action = ft[rows[0].k].action
    return `<p class="act">→ ${esc(action)}</p><table><thead><tr>${r.cols.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.map((z, n) => {
      const la = D.cells.lat[z.i].toFixed(5), ln = D.cells.lng[z.i].toFixed(5)
      return `<tr><td>${n + 1}</td><td>${esc(zoneName(z.i))}</td><td>${esc(String(streetOf(z.i) || '—').replace(/\s+/g, ' '))}</td><td class="num">${Math.round(idx[z.i] * 100)}</td><td>${esc(ft[z.k].name)} +${z.v.toFixed(2)}${z.k !== rows[0].k ? ` → ${esc(ft[z.k].action)}` : ''}</td><td><a href="https://www.openstreetmap.org/?mlat=${la}&mlon=${ln}#map=17/${la}/${ln}">${la}, ${ln}</a></td></tr>`
    }).join('')}</tbody></table>`
  }
  const mx = Math.max(...hourly)
  const bars = hourly.map((v, h) => `<rect x="${h * 22 + 2}" y="${100 - (v / mx) * 90}" width="18" height="${(v / mx) * 90}" fill="${NIGHT.includes(h) ? '#5b3fd1' : '#c9c1f0'}"/><text x="${h * 22 + 11}" y="114" font-size="8" text-anchor="middle">${String(h).padStart(2, '0')}</text>`).join('')
  const catRows = cats.map((c, k) => [c, userReports.filter((x) => (x.c ?? 4) === k).length]).filter((x) => x[1])
  const html = `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Umida — ${esc(r.title)} — ${esc(month)}</title><style>
  body{font:13px/1.45 -apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#1c1830;max-width:820px;margin:24px auto;padding:0 20px}
  h1{font-size:24px;margin:0}h2{font-size:16px;margin:22px 0 4px;color:#3a2a8c}.sub{color:#5f5a73;margin:2px 0 12px}
  .meta{display:flex;justify-content:space-between;color:#5f5a73;border-bottom:2px solid #5b3fd1;padding-bottom:8px}
  .k{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:14px 0}.k div{background:#f4f1ff;border-radius:10px;padding:10px}.k b{font-size:22px;display:block}
  table{width:100%;border-collapse:collapse;font-size:12px}th,td{text-align:left;padding:5px 6px;border-bottom:1px solid #e6e2f3}th{background:#f4f1ff}.num{text-align:right;font-weight:700}
  a{color:#3a2a8c}.act{margin:0 0 6px;font-weight:600}.none{color:#8a849c}.foot{margin-top:24px;color:#5f5a73;font-size:11px;border-top:1px solid #e6e2f3;padding-top:8px}
  .pbtn{display:block;margin:0 0 12px auto;background:#5b3fd1;color:#fff;border:0;border-radius:10px;padding:10px 14px;font-weight:700;cursor:pointer}
  @media (max-width:600px){body{margin:12px auto;padding:0 12px}.k{grid-template-columns:1fr}table{font-size:11px}}@media print{.pbtn{display:none}body{margin:0}h2{break-after:avoid}table{break-inside:auto}tr{break-inside:avoid}}
  </style></head><body>
  <button class="pbtn">${r.print}</button>
  <div class="meta"><span>${esc(r.made)}</span><span>${esc(r.period)}: ${esc(month)}</span></div>
  <h1>${esc(r.title)}</h1><p class="sub">${esc(r.sub)}</p>
  <p>${esc(r.basis.replace('{n}', N))}</p>
  <div class="k"><div><b>${Math.round(avg * 100)}</b>${r.k1}</div><div><b>${high}</b>${r.k2}</div><div><b>${D.places.reports.length + userReports.length}</b>${r.k3}</div></div>
  ${GROUPS.map((G) => `<h2>${r[G.id]}</h2>${table(G.id)}`).join('')}
  <h2>${r.hourly}</h2><svg viewBox="0 0 530 120" width="100%" role="img" aria-label="${r.hourly}">${bars}</svg>
  ${catRows.length ? `<h2>${r.cats}</h2><table><tbody>${catRows.map(([c, n]) => `<tr><td>${esc(c)}</td><td class="num">${n}</td></tr>`).join('')}</tbody></table>` : ''}
  <p class="foot">${esc(r.foot)}</p></body></html>`
  return { html, picked }
}

export function openReport(args) {
  const { html } = buildReport(args)
  const w = window.open('', '_blank')
  if (!w) return false
  w.document.open(); w.document.write(html); w.document.close()
  w.document.querySelector('.pbtn')?.addEventListener('click', () => w.print()) // без inline-скрипта: его запретил бы CSP
  return true
}
