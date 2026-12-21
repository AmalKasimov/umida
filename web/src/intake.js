// ИИ-разбор сообщения о происшествии — работает на устройстве, текст никуда не отправляется.
// По свободному тексту на русском или узбекском (кириллица/латиница) определяет
// место (станция метро, ориентир или улица из графа OSM), время и тип происшествия.
// В пилоте этот модуль заменяется языковой моделью на сервере в Узбекистане с тем же форматом ответа.
import { translit } from './i18n.js'

// Ключ для нечёткого сравнения: латиница, без апострофов, о/а и q/k, x/h не различаются
export const norm = (s) => translit(s.toLowerCase().replace(/ё/g, 'е'))
  .replace(/[ʻʼ'‘’`]/g, '').replace(/q/g, 'k').replace(/x/g, 'h').replace(/o/g, 'a')
  .replace(/iy/g, 'i').replace(/yu/g, 'u').replace(/(.)\1+/g, '$1')
const words = (s) => norm(s).split(/[^a-z0-9]+/).filter(Boolean)

const GENERIC = new Set(['ulitsa', 'prospekt', 'prаezd', 'praezd', 'tupik', 'pereulak', 'plashad', 'masiv', 'kuchasi', 'kchasi', 'kucha', 'sker', 'mavze', 'i', 'ii', 'n', 'nchi', 'nchi'].map((w) => norm(w)))
const isGeneric = (w) => GENERIC.has(w) || /^\d/.test(w) || w.length < 3

// Ориентиры Ташкента, которых нет среди станций (координаты приблизительные, точность сетки — 250 м)
const LANDMARKS = [
  { name: 'Бродвей (Сайилгох)', keys: ['бродвей', 'сайилгох', 'sayilgoh'], lat: 41.3113, lng: 69.2766 },
  { name: 'Алайский рынок', keys: ['алайск', 'олой бозор', 'oloy'], lat: 41.3218, lng: 69.2822 },
  { name: 'Ташкент Сити', keys: ['ташкент сити', 'tashkent city', 'тошкент сити'], lat: 41.3152, lng: 69.2486 },
  { name: 'Мэджик Сити', keys: ['мэджик сити', 'меджик сити', 'magic city'], lat: 41.3032, lng: 69.2453 },
  { name: 'Анхор', keys: ['анхор', 'anhor', 'ankhor'], lat: 41.3185, lng: 69.251 },
  { name: 'Самарканд Дарвоза', keys: ['самарканд дарвоза', 'samarqand darvoza'], lat: 41.3165, lng: 69.2256 },
  { name: 'Чорсу базар', keys: ['чорсу базар', 'chorsu bozor', 'чорсу бозор'], lat: 41.3265, lng: 69.2347 },
].map((l) => ({ ...l, nk: l.keys.map(norm) }))

// Слово из текста совпадает с токеном названия, если начинается с его основы (учёт падежей: «Ойбеке», «Chilonzorda»)
const tokHit = (tw, tok) => tw.some((w) => w === tok || (tok.length >= 4 && w.startsWith(tok.slice(0, Math.max(4, tok.length - 1)))))

function nameScore(tw, name) {
  const toks = words(name).filter((w) => !isGeneric(w))
  if (!toks.length) return 0
  const hit = toks.filter((t) => tokHit(tw, t)).length
  if (!tokHit(tw, toks[0]) && hit < toks.length) return 0
  if (hit < Math.ceil(toks.length / 2)) return 0
  return hit / toks.length + Math.min(toks.join('').length, 14) / 40
}

const HERE = ['здесь', 'тут', 'рядом со мной', 'где я', 'возле меня', 'shu yerda', 'bu yerda', 'yonimda', 'shu yer'].map(norm)
const METRO = ['метро', 'станци', 'metro', 'bekat'].map(norm)

export function findPlace(text, D, G) {
  const tw = words(text), nt = ' ' + words(text).join(' ') + ' '
  let best = null
  const take = (c) => { if (c.score > 0 && (!best || c.score > best.score)) best = c }
  const metro = METRO.some((m) => nt.includes(m))
  for (const st of D.places.stations) {
    const s = nameScore(tw, st.name)
    if (s) take({ kind: 'metro', label: st.name, lat: st.lat, lng: st.lng, score: s + 1 + (metro ? 0.5 : 0) })
  }
  for (const l of LANDMARKS) if (l.nk.some((k) => nt.includes(' ' + k) || nt.includes(k))) take({ kind: 'landmark', label: l.name, lat: l.lat, lng: l.lng, score: 1.6 })
  if (G) {
    for (let k = 0; k < G.names.length; k++) {
      if (!G.namePt[k]) continue
      const name = G.names[k]
      let s = nameScore(tw, name)
      if (!s) continue
      const toks = words(name).filter((w) => !isGeneric(w))
      if (toks.join('').length < 5) continue // короткие названия дают ложные совпадения со словами
      if (/улица|проспект|площадь/i.test(name)) s += 0.15
      if (/проезд|тупик/i.test(name)) s -= 0.2
      take({ kind: 'street', label: name, lat: G.namePt[k].lat, lng: G.namePt[k].lng, score: s })
    }
  }
  if (best) return best
  if (HERE.some((h) => nt.includes(' ' + h))) return { kind: 'here' }
  return null
}

// ---- время
const kw = (a) => a.map(norm)
const NOW = kw(['сейчас', 'только что', 'прямо сейчас', 'щас', 'hozir', 'hozirgina', 'ҳозир'])
const PARTS = [
  { h: 8, k: kw(['утром', 'утро', 'ertalab', 'tongda']) },
  { h: 14, k: kw(['днём', 'днем', 'в обед', 'kunduzi', 'tushda']) },
  { h: 19, k: kw(['после работы', 'после учёбы', 'после учебы', 'ishdan keyin', 'darsdan keyin']) },
  { h: 20, k: kw(['вечером', 'вечер', 'kechqurun', 'kechki', 'кечкурун']) },
  { h: 23, k: kw(['ночью', 'ночь', 'поздно', 'kechasi', 'tunda', 'tun']) },
]
export function findTime(text, nowH) {
  const nt = ' ' + words(text).join(' ') + ' ', raw = text.toLowerCase()
  let day = 0, h = null, approx = false, mm = 0
  if (/позавчера|o.?tgan kuni|uch kun/.test(raw)) day = -2
  else if (/вчера|kecha(?!si)|kecha kech|кеча/.test(raw)) day = -1
  const part = PARTS.find((p) => p.k.some((k) => nt.includes(' ' + k)))
  const m = raw.match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/) || raw.match(/(?:в|около|к|часов в|soat|соат)\s*(\d{1,2})(?!\d)/)
  if (m) {
    h = +m[1]; mm = m[2] && m[0].match(/[:.]/) ? +m[2] : 0
    if (part && h < 12 && part.h >= 19) h += 12 // «в 10 вечера»
    if (part && part.h === 23 && h >= 12 && h < 19) h = h // «в 23 ночью» — как есть
    if (h === 12 && part?.h === 23) h = 0
  } else if (part) { h = part.h; approx = true }
  const now = NOW.some((k) => nt.includes(' ' + k))
  if (h === null && (now || day === 0)) return { h: nowH, day: 0, now: true, given: now }
  return { h: h ?? 20, mm, day, now: false, approx: approx || h === null, given: h !== null || day !== 0 }
}

// ---- тип происшествия: c — индекс причины в t.cats, svc — куда обращаться
export const TYPES = [
  { id: 'attack', c: 1, svc: 'police', person: true, k: kw(['ударил', 'избил', 'напал', 'толкнул', 'схватил', 'urdi', 'hujum', 'itarib']) },
  { id: 'rob', c: 4, svc: 'police', person: true, k: kw(['украл', 'отобрал', 'вырвал', 'ограб', 'кража', 'стащил', 'ogirla', 'tortib ol']) },
  { id: 'follow', c: 1, svc: 'police', person: true, k: kw(['за мной', 'за нами', 'шел за', 'шёл за', 'идет за', 'идёт за', 'шли за', 'следил', 'следит', 'преследов', 'ходит за', 'ехал за', 'taqib', 'ortimdan', 'orqamdan', 'poylab', 'kuzatib yur']) },
  { id: 'harass', c: 1, svc: 'police', person: true, k: kw(['приста', 'пристал', 'домога', 'лапа', 'трогал', 'хватал', 'свист', 'оскорб', 'непристой', 'приставал', 'клеил', 'гап от', 'gap ot', 'shilqim', 'tegajon', 'xirajon', 'haqorat', 'qol tekiz', 'ushlab ol', 'bezov']) },
  { id: 'expose', c: 1, svc: 'police', person: true, k: kw(['оголил', 'оголя', 'эксгибицион', 'показывал себя', 'yalangoch']) },
  { id: 'group', c: 3, svc: 'police', person: false, k: kw(['компания', 'группа', 'толпа', 'пьян', 'парни', 'парней', 'мужики', 'guruh', 'yigitlar', 'mast', 'toda']) },
  { id: 'dark', c: 0, svc: 'hokim', person: false, k: kw(['темно', 'темн', 'не горит', 'не горят', 'нет света', 'фонар', 'освещ', 'qorongi', 'chiroq', 'yoritil']) },
  { id: 'empty', c: 2, svc: 'police', person: false, k: kw(['безлюд', 'никого', 'пусто', 'пустын', 'odamsiz', 'hech kim', 'huvillab']) },
]
const URGENT = kw(['помогите', 'помоги', 'спасите', 'страшно сейчас', 'yordam', 'qutqar'])

export function findType(text) {
  const nt = ' ' + words(text).join(' ') + ' '
  const hits = TYPES.filter((t) => t.k.some((k) => nt.includes(' ' + k) || (k.length >= 5 && nt.includes(k))))
  return hits
}

// Разобрать сообщение; prev — уже понятое из предыдущих сообщений этого разговора
export function parseMessage(text, { D, G, nowH }, prev = {}) {
  const place = findPlace(text, D, G)
  const time = findTime(text, nowH)
  const types = findType(text)
  const nt = ' ' + words(text).join(' ') + ' '
  const urgentWord = URGENT.some((k) => nt.includes(' ' + k))
  const out = {
    text: prev.text ? prev.text + ' ' + text : text,
    place: place && place.kind !== 'here' ? place : prev.place || (place?.kind === 'here' ? place : null),
    time: time.given || !prev.time ? time : prev.time,
    types: types.length ? types : prev.types || [],
  }
  out.type = out.types[0] || null
  out.urgent = urgentWord || (time.now && time.given && out.types.some((t) => t.person))
  return out
}

// Дата происшествия по времени Ташкента
export function incidentDate(day) {
  const d = new Date(Date.now() + day * 864e5)
  try { return new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Tashkent' }).format(d) } catch { return d.toLocaleDateString('ru-RU') }
}
