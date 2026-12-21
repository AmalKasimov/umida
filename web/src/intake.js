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

// Слово из текста совпадает с токеном названия, если это его основа + падежное окончание («Ойбеке», «Chilonzorda»).
// Последнюю букву отбрасываем только у названий на гласную («Минора» → «Миноре»), окончание — не длиннее 4 букв,
// иначе «было» находит улицу Билол, а «Юнусабад» — станцию Юнус Ражабий.
const tokHit = (tw, tok) => {
  const stem = tok.length >= 5 && /[aeiuy]$/.test(tok) ? tok.slice(0, -1) : tok
  return tw.some((w) => w === tok || (tok.length >= 4 && w.startsWith(stem) && w.length - stem.length <= 4))
}
// Приветствия и частые слова, похожие на названия улиц
const NOT_PLACE = new Set(['салом', 'ассалому', 'алайкум', 'рахмат', 'раҳмат', 'привет', 'спасибо', 'здравствуйте', 'salom', 'assalomu', 'alaykum', 'rahmat', 'qorongi', 'qorongu'].map((w) => norm(w)))
// Русские формы названий станций, которые в данных записаны по-узбекски
const STATION_ALIAS = { 'Космонавтлар': ['космонавт'], 'Дустлик': ['дружба народов', 'dostlik'], 'Амир Темур хиёбони': ['сквер амира темура', 'сквере амира темура'] }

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
  const tw = words(text).filter((w) => !NOT_PLACE.has(w)), nt = ' ' + tw.join(' ') + ' '
  let best = null
  const take = (c) => { if (c.score > 0 && (!best || c.score > best.score)) best = c }
  const metro = METRO.some((m) => nt.includes(m))
  for (const st of D.places.stations) {
    const alias = (STATION_ALIAS[st.name] || []).some((a) => nt.includes(' ' + words(a).join(' ')))
    const s = alias ? 1.2 : nameScore(tw, st.name)
    if (s) take({ kind: 'metro', label: st.name, lat: st.lat, lng: st.lng, score: s + 1 + (metro ? 0.5 : 0) })
  }
  for (const l of LANDMARKS) if (l.nk.some((k) => nt.includes(' ' + k) || nt.includes(k))) take({ kind: 'landmark', label: l.name, lat: l.lat, lng: l.lng, score: l.nk.some((k) => k.includes(' ') && nt.includes(' ' + k)) ? 3 : 1.6 }) // «Ташкент Сити» важнее станции «Ташкент»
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
// «в 45 квартале», «в 30 метрах», «в 5 минутах» — это не время
const NOT_HOUR = /^(?:-\p{L}{1,3}(?!\p{L})|[\s-]*(?:метр|м(?!\p{L})|км|шаг|мин|квартал|кв(?!\p{L})|микрорайон|мкр|массив|дом|подъезд|школ|автобус|маршрут|троллейбус|этаж|раз|лет|год|дн|человек|kvartal|mavze|metr|daqiqa|maktab|uy(?!\p{L})))/u
const HOUR_RES = [
  /(?<![\p{L}\d])(\d{1,2})(?!\d)\s*(?:часов|часа|час|ч)?\s*(утра|вечера|ночи|дня(?!\s*назад))/gu,
  /(?<!\p{L})(?:в|около|к|после|часов в|soat|соат)\s*(\d{1,2})(?![\d:]|\.\d)/gu,
]
// Час по словам «утра / дня / вечера / ночи» → 0–23
const to24 = (h, part) => {
  if (h > 12) return h
  if (part === 'eve') return h === 12 ? 0 : h + 12
  if (part === 'night') return h === 12 ? 0 : h >= 8 ? h + 12 : h // «11 ночи» = 23, «2 часа ночи» = 2
  if (part === 'day') return h <= 7 ? h + 12 : h
  if (part === 'morning') return h === 12 ? 0 : h
  return h
}
const NEAR = { утра: 'morning', дня: 'day', вечера: 'eve', ночи: 'night' }
const PART_NAME = { 8: 'morning', 14: 'day', 19: 'eve', 20: 'eve', 23: 'night' }
const daysAgo = (raw) => {
  const m = raw.match(/(?<!\d)(\d{1,2})\s*(?:дн\p{L}*\s*назад|kun\s*(?:oldin|avval))/u)
  if (m) return -Math.min(+m[1], 60)
  if (/позавчера|два дня назад|o.?tgan kuni|ikki kun (?:oldin|avval)/.test(raw)) return -2
  if (/три дня назад|uch kun (?:oldin|avval)/.test(raw)) return -3
  if (/недел[юи] назад|bir hafta (?:oldin|avval)/.test(raw)) return -7
  if (/вчера|kecha(?!si)|кеча(?!си)/.test(raw)) return -1
  return 0
}
export function findTime(text, nowH) {
  const nt = ' ' + words(text).join(' ') + ' ', raw = text.toLowerCase().replace(/ё/g, 'е')
  let day = daysAgo(raw), h = null, approx = false, mm = 0
  const part = PARTS.find((p) => p.k.some((k) => nt.includes(' ' + k)))
  const clock = raw.match(/(?<![\d.:])([01]?\d|2[0-3]):([0-5]\d)(?!\d)/) || raw.match(/(?<!\p{L})(?:в|около|к|soat|соат)\s*([01]?\d|2[0-3])\.([0-5]\d)(?![\d.])/u)
  if (clock) { h = to24(+clock[1], +clock[1] ? PART_NAME[part?.h] : null); mm = +clock[2] }
  else {
    for (const re of HOUR_RES) {
      for (const m of raw.matchAll(re)) {
        const v = +m[1]
        if (v > 23 || (!m[2] && NOT_HOUR.test(raw.slice(m.index + m[0].length)))) continue
        h = to24(v, m[2] ? NEAR[m[2]] : PART_NAME[part?.h]); break
      }
      if (h !== null) break
    }
    if (h === null && part) { h = part.h; approx = true }
  }
  const now = NOW.some((k) => nt.includes(' ' + k))
  if (h === null && (now || day === 0)) return { h: nowH, day: 0, now: true, given: now }
  // «в 10 вечера» днём — это уже прошедший вечер, а не будущее
  if (day === 0 && h > nowH && !/сегодня|bugun|бугун/.test(raw)) day = -1
  return { h: h ?? 20, mm, day, now: false, approx: approx || h === null, given: true }
}

// ---- тип происшествия: c — индекс причины в t.cats, svc — куда обращаться
export const TYPES = [
  { id: 'attack', c: 1, svc: 'police', person: true, k: kw(['ударил', 'избил', 'напал', 'толкнул', 'схватил', 'hujum', 'itarib']), re: /(?<!\p{L})(?:бь[её]т|бьют|бил[аи]? меня|избива|напада|хвата[ею]т|душит|душил|угрожа|изнасил|насилу|насили[еяю]|похит|запер(?:ли)? меня|удержива|не (?:выпуска|отпуска)|с ножом|urdi|urib|uryap|urmoqda|zo.?rla|nomusi|chiqarmay|qo.?yib yubormay|bo.?g.?yap)/u },
  { id: 'rob', c: 4, svc: 'police', person: true, k: kw(['украл', 'отобрал', 'вырвал', 'ограб', 'кража', 'стащил', 'ogirla', 'tortib ol']) },
  { id: 'follow', c: 1, svc: 'police', person: true, k: kw(['преследу', 'следом за', 'ergash', 'за мной', 'за нами', 'шел за', 'шёл за', 'идет за', 'идёт за', 'шли за', 'следил', 'следит', 'преследов', 'ходит за', 'ехал за', 'taqib', 'ortimdan', 'orqamdan', 'poylab', 'kuzatib yur']), re: /(?<!\p{L})ид[её]т следом|(?<!\p{L})ш[её]л следом/u },
  { id: 'harass', c: 1, svc: 'police', person: true, k: kw(['yopish', 'трога', 'щупа', 'приста', 'пристал', 'домога', 'лапа', 'трогал', 'хватал', 'свист', 'оскорб', 'непристой', 'приставал', 'клеил', 'гап от', 'gap ot', 'shilqim', 'tegajon', 'xirajon', 'haqorat', 'qol tekiz', 'ushlab ol', 'bezov']) },
  { id: 'expose', c: 1, svc: 'police', person: true, k: kw(['оголил', 'оголя', 'эксгибицион', 'показывал себя', 'yalangoch']) },
  { id: 'group', c: 3, svc: 'police', person: false, k: kw(['компания', 'группа', 'толпа', 'пьян', 'парни', 'парней', 'мужики', 'guruh', 'yigitlar', 'toda']), re: /(?<!\p{L})mast(?!\p{L})/u },
  { id: 'dark', c: 0, svc: 'hokim', person: false, k: kw(['темно', 'темн', 'не горит', 'не горят', 'нет света', 'фонар', 'освещ', 'qorongi', 'chiroq', 'yoritil']) },
  { id: 'empty', c: 2, svc: 'police', person: false, k: kw(['безлюд', 'никого', 'пусто', 'пустын', 'odamsiz', 'hech kim', 'huvillab']) },
]
const URGENT = kw(['помогите', 'помоги', 'спасите', 'страшно сейчас', 'yordam', 'qutqar'])

// Тяжёлые случаи: подсказка SOS / 102 нужна всегда, даже если место, время и тип не поняты
const SEVERE = /изнасил|насилу|(?<!\p{L})(?:бьет|бьют|избива|душит|угрожа|похит|удержива|запер(?:ли)? меня|с ножом|боюсь)|не (?:выпуска|отпуска)\p{L}* меня|мне (?:очень |так )?страшно|zo.?rla|nomusi|qo.?rqyap|uryap|chiqarmayap|tahdid/u
// Настоящее время: происходит сейчас
const PRESENT = /(?<!\p{L})(?:преследу[ею]т|трога[ею]т|приста[ею]т|хвата[ею]т|(?:идет|идут|едет) (?:за|следом)|следит)|(?:yap|moqda)(?:ti|di|tilar|dilar|man|miz)?(?!\p{L})/u
const clean = (text) => text.toLowerCase().replace(/ё/g, 'е').replace(/[ʻʼ‘’`]/g, "'")
  .replace(/никто\s+(?:меня\s+|ко мне\s+|за мной\s+)?не\s+\p{L}+/gu, ' ') // «никто не приставал» — не происшествие

export function findType(text) {
  const raw = clean(text), nt = ' ' + words(raw).join(' ') + ' '
  return TYPES.filter((t) => t.re?.test(raw) || t.k.some((k) => nt.includes(' ' + k) || (k.length >= 5 && nt.includes(k))))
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
  const raw = clean(text)
  out.urgent = urgentWord || SEVERE.test(raw) || (time.now && (time.given || PRESENT.test(raw)) && types.some((t) => t.person))
  return out
}

// Дата происшествия по времени Ташкента
export function incidentDate(day) {
  const d = new Date(Date.now() + day * 864e5)
  try { return new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Tashkent' }).format(d) } catch { return d.toLocaleDateString('ru-RU') }
}
