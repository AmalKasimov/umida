// P1: чек-ины «Ты в порядке?», предупреждение о зоне риска, лента отметок рядом,
// кабинет партнёра «Call Umida», ссылка «Следи за мной» для близких.
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

export const GX = {
  ru: {
    ciTitle: 'Чек-ины «Ты в порядке?»',
    ciIntro: 'Umida будет спрашивать через выбранный интервал. Не ответили за 30 секунд — близким уйдёт сигнал с геолокацией.',
    ciEvery: 'Спрашивать каждые', min: 'мин', sec: 'с', ciStart: 'Включить чек-ины', ciStop: 'Выключить', ciNext: 'Следующий вопрос через {t}',
    ciAsk: 'Ты в порядке?', ciAskSub: 'Ответьте, иначе через {n} с близким уйдёт сигнал', ciOk: 'Да, всё хорошо', ciHelp: 'Нужна помощь',
    ciOkToast: 'Отлично. Спросим снова через {m} {u}', ciMsg: 'не ответила на чек-ин «Ты в порядке?»',
    zoneTitle: 'Впереди зона высокого риска', zoneHere: 'Вы в зоне высокого риска', zoneText: 'Индекс {v}/100{st}. Держитесь освещённой стороны и людных мест.',
    zoneSafe: 'Ближайшее открытое место: {p} — {d}', zoneGo: 'К безопасному месту', zoneOk: 'Понятно',
    zoneNotif: 'Umida: впереди зона высокого риска',
    feedTitle: 'Свежие отметки рядом', feedIntro: 'Анонимные отметки «здесь страшно» за 72 часа в радиусе 1,5 км от {w}.',
    feedCenter: 'центра карты', feedPoint: 'выбранной точки', feedNone: 'Рядом отметок нет.', feedDemo: 'демо', feedMine: 'ваша',
    ago: { now: 'только что', m: '{n} мин назад', h: '{n} ч назад' },
    pcTitle: 'Кабинет партнёра «Call Umida»', pcOpen: 'Я сотрудник этого места', pcIntro: 'Часы работы и статус сразу учитываются в маршрутах: Umida ведёт только через открытые места.',
    pc24: 'Круглосуточно', pcFrom: 'С', pcTo: 'До', pcClosed: 'Сегодня закрыто (до конца дня)', pcSave: 'Сохранить', pcSaved: 'Сохранено — маршруты пересчитаны',
    pcNote: 'В MVP изменения хранятся на этом устройстве. В пилоте — вход партнёра по коду от UNDP.',
    hours: '{a}–{b}', closedTmp: 'временно закрыто',
    fmTitle: 'Ссылка «Следи за мной»', fmIntro: 'Близкий откроет ссылку и увидит маршрут, время выхода и где вы, по расчёту времени, примерно сейчас. Точка старта округляется до ~100 м, ссылка перестаёт работать через 3 часа после прибытия.', fwExpired: 'Ссылка «Следи за мной» устарела.',
    fmBtn: 'Отправить ссылку близким', fmCopied: 'Ссылка скопирована', fmText: 'Слежу за дорогой в Umida — открой, чтобы видеть мой путь',
    fmNeed: 'Сначала постройте маршрут и запустите «Проводи меня» или навигацию.',
    fwTitle: 'Вы следите за поездкой', fwText: 'Вышла в {s}, должна прийти к {e}. Пройдено ≈ {p}%.', fwDone: 'Время в пути вышло. Если она не написала «Дошла» — позвоните ей.',
    fwNote: 'MVP: положение рассчитано по времени и маршруту. В пилоте — живая геолокация через сервер.', fwStop: 'Закрыть',
  },
  uz: {
    ciTitle: "«Yaxshimisiz?» tekshiruvlari",
    ciIntro: "Umida tanlangan oraliqda so'raydi. 30 soniyada javob bermasangiz — yaqinlaringizga joylashuv bilan signal ketadi.",
    ciEvery: "So'rash oralig'i", min: 'daqiqa', sec: 'soniya', ciStart: 'Tekshiruvni yoqish', ciStop: "O'chirish", ciNext: 'Keyingi savolgacha: {t}',
    ciAsk: 'Yaxshimisiz?', ciAskSub: "Javob bering, aks holda {n} s dan keyin yaqinlarga signal ketadi", ciOk: 'Ha, hammasi yaxshi', ciHelp: 'Yordam kerak',
    ciOkToast: "Yaxshi. {m} {u}dan keyin yana so'raymiz", ciMsg: "«Yaxshimisiz?» savoliga javob bermadi",
    zoneTitle: 'Oldinda yuqori xavfli zona', zoneHere: 'Siz yuqori xavfli zonadasiz', zoneText: "Indeks {v}/100{st}. Yoritilgan tomondan va odamli joylardan yuring.",
    zoneSafe: 'Eng yaqin ochiq joy: {p} — {d}', zoneGo: 'Xavfsiz joyga', zoneOk: 'Tushunarli',
    zoneNotif: 'Umida: oldinda yuqori xavfli zona',
    feedTitle: 'Yaqindagi yangi belgilar', feedIntro: "{w} 1,5 km radiusda so'nggi 72 soatdagi anonim «bu yer qo'rqinchli» belgilari.",
    feedCenter: 'xarita markazidan', feedPoint: 'tanlangan nuqtadan', feedNone: "Yaqinda belgi yo'q.", feedDemo: 'demo', feedMine: 'sizniki',
    ago: { now: 'hozirgina', m: '{n} daq oldin', h: '{n} soat oldin' },
    pcTitle: '«Call Umida» hamkor kabineti', pcOpen: 'Men shu joy xodimiman', pcIntro: "Ish vaqti va holat yo'nalishlarda darhol hisobga olinadi: Umida faqat ochiq joylar orqali olib boradi.",
    pc24: 'Kecha-kunduz', pcFrom: 'Dan', pcTo: 'Gacha', pcClosed: 'Bugun yopiq (kun oxirigacha)', pcSave: 'Saqlash', pcSaved: "Saqlandi — yo'nalishlar qayta hisoblandi",
    pcNote: "MVPda o'zgarishlar shu qurilmada saqlanadi. Pilotda — UNDP bergan kod bilan kirish.",
    hours: '{a}–{b}', closedTmp: 'vaqtincha yopiq',
    fmTitle: '«Meni kuzat» havolasi', fmIntro: "Yaqiningiz havolani ochib, yo'nalish, chiqish vaqti va taxminan qayerdaligingizni ko'radi. Boshlanish nuqtasi ~100 m gacha yaxlitlanadi, havola yetib borgandan 3 soat keyin ishlamaydi.", fwExpired: "«Meni kuzat» havolasining muddati tugagan.",
    fmBtn: 'Havolani yaqinlarga yuborish', fmCopied: 'Havola nusxalandi', fmText: "Umida'da yo'limni kuzating — ochib ko'ring",
    fmNeed: "Avval yo'nalish tuzing va «Kuzatib qo'y» yoki navigatsiyani yoqing.",
    fwTitle: 'Siz safarni kuzatyapsiz', fwText: "{s} da chiqdi, {e} gacha yetib borishi kerak. ≈ {p}% bosib o'tildi.", fwDone: "Yo'l vaqti tugadi. «Yetib keldim» yozmagan bo'lsa — qo'ng'iroq qiling.",
    fwNote: "MVP: joylashuv vaqt va yo'nalish bo'yicha hisoblangan. Pilotda — server orqali jonli geolokatsiya.", fwStop: 'Yopish',
  },
}
const f = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k])
const hhmm = (ts) => new Date(ts + 5 * 3600e3).toISOString().slice(11, 16) // время Ташкента
const p2 = (h) => String(h).padStart(2, '0') + ':00'

// Системное уведомление, когда приложение свёрнуто (через service worker, если он есть)
export async function notify(title, body) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted' || !document.hidden) return
    const reg = await navigator.serviceWorker?.getRegistration()
    if (reg) reg.showNotification(title, { body, tag: 'umida', renotify: true, icon: './icon.svg' })
    else new Notification(title, { body })
  } catch { /* уведомления недоступны */ }
}
export const askNotify = () => { try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission() } catch { /* */ } }

/* ------------------------------------------------------------- Чек-ины */
export const CI_REPLY = 30 // секунд на ответ
export function CheckInCard({ x, ci, setCi, fast }) {
  const [every, setEvery] = useState(10)
  const [, tick] = useState(0)
  useEffect(() => { if (!ci) return; const id = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(id) }, [!!ci])
  const unit = fast ? 1000 : 60000
  const left = ci ? Math.max(0, Math.round((ci.next - Date.now()) / 1000)) : 0
  const mmss = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`
  return (
    <div className="card">
      <b>{x.ciTitle}</b>
      <p className="muted" style={{ marginTop: 4 }}>{x.ciIntro}</p>
      {!ci ? (
        <div className="row" style={{ alignItems: 'center' }}>
          <label className="small" htmlFor="ciev">{x.ciEvery}</label>
          <select className="t" id="ciev" value={every} onChange={(e) => setEvery(+e.target.value)} style={{ width: 'auto' }}>
            {[5, 10, 15, 30].map((m) => <option key={m} value={m}>{m} {fast ? x.sec : x.min}</option>)}
          </select>
          <button className="btn primary grow" onClick={() => { askNotify(); setCi({ every, unit, next: Date.now() + every * unit, ask: null }) }}>{x.ciStart}</button>
        </div>
      ) : (
        <div className="row" style={{ alignItems: 'center' }}>
          <span className="grow">{f(x.ciNext, { t: mmss })}</span>
          <button className="btn" onClick={() => setCi(null)}>{x.ciStop}</button>
        </div>
      )}
    </div>
  )
}

export function CheckInAsk({ x, ci, onOk, onHelp }) {
  const [, tick] = useState(0)
  useEffect(() => { const id = setInterval(() => tick((n) => n + 1), 250); return () => clearInterval(id) }, [])
  const n = Math.max(0, Math.ceil((ci.ask - Date.now()) / 1000))
  return createPortal(
    <div className="modal ciask" role="alertdialog" aria-modal="true" aria-labelledby="ciaskh">
      <div className="box center">
        <h2 id="ciaskh">{x.ciAsk}</h2>
        <div className="count" aria-live="assertive">{n}</div>
        <p className="muted">{f(x.ciAskSub, { n })}</p>
        <button className="btn primary block big" autoFocus onClick={onOk}>✓ {x.ciOk}</button>
        <button className="btn danger block" style={{ marginTop: 8 }} onClick={onHelp}>{x.ciHelp}</button>
      </div>
    </div>, document.body)
}

/* ------------------------------------------------- Предупреждение о зоне риска */
export function ZoneAlert({ x, z, onGo, onClose, fmtD, placeName }) {
  return (
    <div className="zonealert" role="alert">
      <b>⚠️ {z.here ? x.zoneHere : x.zoneTitle}</b>
      <div>{f(x.zoneText, { v: z.v, st: z.street ? ` · ${z.street}` : '' })}</div>
      {z.safe && <div className="small">{f(x.zoneSafe, { p: placeName(z.safe), d: fmtD(z.safeM) })}</div>}
      <div className="row" style={{ marginTop: 6 }}>
        {z.safe && <button className="btn primary mini" onClick={onGo}>🛡 {x.zoneGo}</button>}
        <button className="btn mini" onClick={onClose}>{x.zoneOk}</button>
      </div>
    </div>
  )
}

/* ------------------------------------------------- Лента свежих отметок рядом */
// Демо-отметки из данных получают псевдо-время за последние 72 ч (детерминированно по координатам)
export function feedItems(D, userReports, center, now = Date.now()) {
  const demo = D.places.reports.map((r, k) => {
    const s = Math.abs(Math.sin(r.lat * 1e4 + r.lng * 7e3 + k))
    return { lat: r.lat, lng: r.lng, ts: now - Math.floor(s * 72) * 3600e3 - Math.floor((s * 977) % 60) * 60e3, c: Math.floor((s * 131) % 4), demo: true }
  })
  const mine = userReports.map((r) => ({ ...r, ts: r.ts || now, c: r.c ?? 4, mine: true }))
  return [...mine, ...demo]
    .map((r) => ({ ...r, m: D.dkm(center.lat, center.lng, r.lat, r.lng) * 1000 }))
    .filter((r) => r.m <= 1500 && now - r.ts <= 72 * 3600e3)
    .sort((a, b) => b.ts - a.ts)
}
export function Feed({ x, items, cats, onPick, street, fmtD, point }) {
  const ago = (ts) => { const m = Math.round((Date.now() - ts) / 60e3); return m < 2 ? x.ago.now : m < 60 ? f(x.ago.m, { n: m }) : f(x.ago.h, { n: Math.round(m / 60) }) }
  return (
    <div className="card feed">
      <b>{x.feedTitle}</b>
      <p className="muted small" style={{ margin: '4px 0 6px' }}>{f(x.feedIntro, { w: point ? x.feedPoint : x.feedCenter })}</p>
      {!items.length ? <p className="muted">{x.feedNone}</p> : items.slice(0, 6).map((r, k) => (
        <button key={k} className="feedrow" onClick={() => onPick(r)}>
          <span className="tag reports">{cats[r.c] ?? cats[4]}</span>
          <span className="grow">{street(r) || '—'}<span className="zs"> · {fmtD(r.m)}</span></span>
          <span className="zs">{ago(r.ts)}{r.mine ? ` · ${x.feedMine}` : r.demo ? ` · ${x.feedDemo}` : ''}</span>
        </button>
      ))}
    </div>
  )
}

/* ------------------------------------------------- Кабинет партнёра «Call Umida» */
export const tkDay = () => new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10)
export function loadPartners() { try { return JSON.parse(localStorage.getItem('umida-partners') || '{}') } catch { return {} } }
export function applyPartners(D, o = loadPartners()) {
  for (const p of D.places.safe) {
    const v = o[p.id]
    if (p._h24 === undefined) p._h24 = p.h24
    p.h24 = v ? !!v.h24 : p._h24
    p.from = v?.from ?? 8; p.to = v?.to ?? 22
    p.closed = !!v?.closedDay && v.closedDay === tkDay() // «закрыто» действует только в тот день, когда отмечено
  }
}
export function hoursText(p, t, x) { return p.closed ? x.closedTmp : p.h24 ? t.open24 : f(x.hours, { a: p2(p.from), b: p2(p.to === 24 ? 0 : p.to) }) }

export function PartnerEditor({ x, p, onSave }) {
  const [h24, setH24] = useState(!!p.h24), [from, setFrom] = useState(p.from ?? 8), [to, setTo] = useState(p.to ?? 22), [closed, setClosed] = useState(!!p.closed)
  const hs = Array.from({ length: 25 }, (_, h) => h)
  return (
    <div className="pced">
      <b>{x.pcTitle}</b>
      <p className="small muted" style={{ margin: '2px 0 6px' }}>{x.pcIntro}</p>
      <label className="row small"><input type="checkbox" checked={h24} onChange={(e) => setH24(e.target.checked)} /> {x.pc24}</label>
      {!h24 && (
        <div className="row small" style={{ alignItems: 'center', marginTop: 4 }}>
          <label htmlFor="pcf">{x.pcFrom}</label>
          <select id="pcf" className="t" value={from} onChange={(e) => setFrom(+e.target.value)} style={{ width: 'auto' }}>{hs.slice(0, 24).map((h) => <option key={h} value={h}>{p2(h)}</option>)}</select>
          <label htmlFor="pct">{x.pcTo}</label>
          <select id="pct" className="t" value={to} onChange={(e) => setTo(+e.target.value)} style={{ width: 'auto' }}>{hs.slice(1).map((h) => <option key={h} value={h}>{p2(h === 24 ? 0 : h)}</option>)}</select>
        </div>
      )}
      <label className="row small" style={{ marginTop: 6 }}><input type="checkbox" checked={closed} onChange={(e) => setClosed(e.target.checked)} /> {x.pcClosed}</label>
      <button className="btn primary mini" style={{ marginTop: 8 }} disabled={!h24 && from === to % 24} onClick={() => onSave({ h24, from, to, closedDay: closed ? tkDay() : null })}>{x.pcSave}</button>
      <p className="small muted" style={{ margin: '6px 0 0' }}>{x.pcNote}</p>
    </div>
  )
}

/* ------------------------------------------------- «Следи за мной» */
// Точка старта округляется до ~100 м (часто это дом), ссылка перестаёт работать через 3 ч после расчётного прибытия
export const FOLLOW_TTL = 3 * 3600
export const followUrl = (A, B, start, dur, h) => `${location.origin}${location.pathname}#follow=${[A.lat.toFixed(3), A.lng.toFixed(3), B.lat.toFixed(5), B.lng.toFixed(5), Math.round(start / 1000), Math.round(dur), h].join(',')}`
export function parseFollow(hash, now = Date.now()) {
  const v = new URLSearchParams(hash.slice(1)).get('follow'); if (!v) return null
  const a = v.split(',').map(Number)
  if (a.length !== 7 || !a.every(Number.isFinite)) return null
  const [la, lo, lb, lob, start, dur, h] = a
  if (!Number.isInteger(h) || h < 0 || h > 23 || dur < 60 || dur > 6 * 3600) return null
  if (start * 1000 > now + 3600e3 || start * 1000 < now - 2 * 86400e3) return null
  const expired = now > (start + dur + FOLLOW_TTL) * 1000
  return { A: { lat: la, lng: lo }, B: { lat: lb, lng: lob }, start: start * 1000, dur, h, expired }
}
export function FollowMeCard({ x, can, getUrl, toast }) {
  return (
    <div className="card">
      <b>{x.fmTitle}</b>
      <p className="muted" style={{ marginTop: 4 }}>{x.fmIntro}</p>
      <button className="btn block" disabled={!can} onClick={async () => {
        const url = getUrl()
        try { if (navigator.share) { await navigator.share({ title: 'Umida', text: x.fmText, url }); return } await navigator.clipboard.writeText(url); toast(x.fmCopied) } catch { toast(url) }
      }}>📍 {x.fmBtn}</button>
      {!can && <p className="small muted" style={{ margin: '6px 0 0' }}>{x.fmNeed}</p>}
    </div>
  )
}
export function FollowBanner({ x, fw, onClose }) {
  const [, tick] = useState(0)
  useEffect(() => { const id = setInterval(() => tick((n) => n + 1), 2000); return () => clearInterval(id) }, [])
  const frac = Math.min(1, Math.max(0, (Date.now() - fw.start) / 1000 / fw.dur))
  return (
    <div className="followbar" role="status">
      <b>👀 {x.fwTitle}</b>
      <div>{f(x.fwText, { s: hhmm(fw.start), e: hhmm(fw.start + fw.dur * 1000), p: Math.round(frac * 100) })}</div>
      {frac >= 1 && <div className="small" style={{ color: '#d7263d', fontWeight: 700 }}>{x.fwDone}</div>}
      <div className="progress" style={{ margin: '6px 0' }}><div style={{ width: frac * 100 + '%' }} /></div>
      <div className="small muted">{x.fwNote}</div>
      <button className="btn mini" style={{ marginTop: 6 }} onClick={onClose}>{x.fwStop}</button>
    </div>
  )
}
export const followFrac = (fw) => Math.min(1, Math.max(0, (Date.now() - fw.start) / 1000 / fw.dur))
