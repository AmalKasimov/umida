import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import MapView from './MapView.jsx'
import { T, FEATURE_TEXT, placeName, fmt, loc, streetName } from './i18n.js'
import { loadData, hourView, hourlyMeans, reportDelta, isOpen, levelOf, LEVEL_COLORS } from './model.js'
import { loadStreets, planStreetRoutes, instructions, measure } from './streets.js'
import ReportChat from './ReportChat.jsx'
import { norm } from './intake.js'
import { openReport } from './report.js'
import { GX, CheckInCard, CheckInAsk, CI_REPLY, ZoneAlert, Feed, feedItems, applyPartners, loadPartners, hoursText, PartnerEditor, followUrl, parseFollow, FollowMeCard, FollowBanner, followFrac, notify, askNotify } from './Guard.jsx'
import { SX, HoldButton, FakeCall, HiddenSos, useHiddenSos, recordAudio } from './Safety.jsx'

const pad = (h) => String(h).padStart(2, '0') + ':00'
// Время прибытия: если выбран не текущий час (демо 22:00), считаем от начала этого часа, иначе — от «сейчас» по Ташкенту
const arriveAt = (h, minutes) => {
  const tk = new Date(Date.now() + 5 * 3600e3), now = tk.getUTCHours() * 60 + tk.getUTCMinutes()
  const base = h === tk.getUTCHours() ? now : h * 60, t = Math.round(base + minutes) % 1440
  return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0')
}
let UNITS = ['м', 'км'] // переключается вместе с языком
const fmtD = (m) => (m < 1000 ? Math.round(m / 10) * 10 + ' ' + UNITS[0] : (m / 1000).toFixed(1) + ' ' + UNITS[1])
const tashkentHour = () => { try { return +new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Tashkent' }).format(new Date()) % 24 } catch { return new Date().getHours() } }
const tashkentTime = () => { try { return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Tashkent' }).format(new Date()) } catch { return new Date().toTimeString().slice(0, 5) } }
const SIM = 30 // во сколько раз ускорена демо-навигация
const DEMOS = [
  { night: true, name: { ru: 'Ойбек → Хамид Олимжон', uz: 'Oybek → Hamid Olimjon' }, A: { lat: 41.29681, lng: 69.28021 }, B: { lat: 41.31702, lng: 69.29217 } },
  { night: true, name: { ru: 'Анхор → сквер Амира Темура', uz: 'Anhor → Amir Temur xiyoboni' }, A: { lat: 41.3185, lng: 69.251 }, B: { lat: 41.3111, lng: 69.2797 } },
  // дом в зоне высокого риска: на подходе срабатывает предупреждение
  { night: true, name: { ru: 'Алишер Навои → дом, ул. Фурката (с предупреждением)', uz: "Alisher Navoiy → uy, Furqat ko'chasi (ogohlantirish bilan)" }, A: { lat: 41.3115, lng: 69.2584 }, B: { lat: 41.30804, lng: 69.24134 } },
]

function readLang() { try { return localStorage.getItem('umida-lang') === 'uz' ? 'uz' : 'ru' } catch { return 'ru' } }

export default function App() {
  const [D, setD] = useState(null)
  const [lang, setLang] = useState(readLang)
  const t = T[lang], ft = FEATURE_TEXT[lang]
  UNITS = lang === 'uz' ? ['m', 'km'] : ['м', 'км']
  const [fail, setFail] = useState(false)
  const load = () => { setFail(false); loadData().then(setD).catch(() => setFail(true)) }
  useEffect(load, [])
  useEffect(() => { try { localStorage.setItem('umida-lang', lang) } catch { /* нет хранилища */ } document.documentElement.lang = lang }, [lang])
  if (fail) return <div className="loading"><div className="center"><p>{t.loadFail}</p><button className="btn primary" onClick={load}>{t.retry}</button></div></div>
  if (!D) return <div className="loading">{t.loading}</div>
  return <Main D={D} lang={lang} setLang={setLang} t={t} ft={ft} />
}

function Main({ D, lang, setLang, t, ft }) {
  const [H, setH] = useState(tashkentHour)
  const [G, setG] = useState(null)
  const gx = GX[lang]
  const [pver, setPver] = useState(() => { applyPartners(D); return 0 })
  const [pcEdit, setPcEdit] = useState(false)
  const [ci, setCi] = useState(null)
  const [zone, setZone] = useState(null)
  const [fw, setFw] = useState(null) // задаётся из #follow= после проверки (см. read ниже)
  const [nav, setNav] = useState(null)
  const [onb, setOnb] = useState(() => { try { return localStorage.getItem('umida-onb') ? -1 : 0 } catch { return -1 } })
  useEffect(() => { // граф улиц большой: на плохой сети пробуем ещё раз
    let on = true, id
    const go = () => loadStreets(D).then((g) => on && setG(g)).catch(() => { if (on) id = setTimeout(go, 4000) })
    go(); return () => { on = false; clearTimeout(id) }
  }, [D])
  // маршрут из ссылки: #a=lat,lng&b=lat,lng&h=22
  useEffect(() => {
    const read = () => {
    const q = new URLSearchParams(location.hash.slice(1)), pt = (v) => { const [lat, lng] = (v || '').split(',').map(Number); return D.cellAt(lat, lng) >= 0 ? { lat, lng } : null }
    const f = parseFollow(location.hash)
    if (f?.expired) { toast(GX[lang].fwExpired); history.replaceState(null, '', location.pathname); return }
    if (f && D.cellAt(f.A.lat, f.A.lng) >= 0 && D.cellAt(f.B.lat, f.B.lng) >= 0) { setFw(f); setA(f.A); setB(f.B); setH(f.h); setTab('route'); setOnb(-1); setFlyTo({ bounds: [[Math.min(f.A.lng, f.B.lng), Math.min(f.A.lat, f.B.lat)], [Math.max(f.A.lng, f.B.lng), Math.max(f.A.lat, f.B.lat)]] }); return }
    const a = pt(q.get('a')), b = pt(q.get('b')), h = +q.get('h')
    if (q.has('h') && Number.isInteger(h) && h >= 0 && h < 24) setH(h)
    if (a && b) { setNav(null); setA(a); setB(b); setTab('route'); setOnb(-1); setFlyTo({ bounds: [[Math.min(a.lng, b.lng), Math.min(a.lat, b.lat)], [Math.max(a.lng, b.lng), Math.max(a.lat, b.lat)]] }) }
    }
    read(); addEventListener('hashchange', read)
    return () => removeEventListener('hashchange', read)
  }, [D])
  const [tab, setTab] = useState('map')
  const [mode, setMode] = useState('explore')
  const [selected, setSelected] = useState(-1)
  // анонимные отметки хранятся только на этом устройстве: координаты (4 знака ≈ 10 м), час и категория
  const [userReports, setUserReports] = useState(() => { try { const v = JSON.parse(localStorage.getItem('umida-reports')); return Array.isArray(v) ? v.filter((r) => r && Number.isFinite(r.lat) && Number.isFinite(r.lng)) : [] } catch { return [] } })
  useEffect(() => { try { localStorage.setItem('umida-reports', JSON.stringify(userReports)) } catch { /* */ } }, [userReports])
  const [pending, setPending] = useState(null)
  // ИИ-чат для сообщений: разговор живёт, пока открыта страница; точка с карты возвращается в чат
  const [chat, setChat] = useState({ msgs: [], cur: null })
  const [mapPick, setMapPick] = useState(null)
  const [A, setA] = useState(null), [B, setB] = useState(null)
  const [flyTo, setFlyTo] = useState(null)
  const [playing, setPlaying] = useState(false)
  const [toastMsg, setToast] = useState('')
  const [modal, setModal] = useState(null)
  const [placeCard, setPlaceCard] = useState(null)
  const [contacts, setContacts] = useState(t.contactsDefault)
  const [watch, setWatch] = useState(null)
  const [alerts, setAlerts] = useState([])
  const [wmin, setWmin] = useState(15), [fast, setFast] = useState(true)
  const [hVoice, setHVoice] = useState(false)
  const [hRec, setHRec] = useState(() => { try { return localStorage.getItem('umida-rec') === '1' } catch { return false } })
  useEffect(() => { try { localStorage.setItem('umida-rec', hRec ? '1' : '0') } catch { /* */ } }, [hRec])

  const delta = useMemo(() => reportDelta(D, userReports), [D, userReports])
  const view = useMemo(() => hourView(D, H, delta), [D, H, delta])
  const hourly = useMemo(() => hourlyMeans(D, delta), [D, delta])
  const dark = D.meta.dark[H]
  const plan = useMemo(() => {
    if (!A || !B || !G) return null
    // во время навигации маршрут считается по часу и прогнозу на момент старта — не «прыгает» от ползунка
    const pv = nav?.view || view, ph = nav ? nav.h : H
    const p = planStreetRoutes(G, D, pv.idx, A, B, ph)
    if (!p) return { fail: true }
    return { ...p, viaP: p.via >= 0 ? D.places.safe[p.via] : null }
  }, [G, D, nav ? nav.view : view, A, B, nav ? nav.h : H, pver])
  const steps = useMemo(() => (plan && !plan.fail ? instructions(G, plan, lang, (p) => placeName(p, lang), plan.viaP).map((st) => (st.place || !st.street ? st : { ...st, street: streetName(st.street, lang) })) : []), [G, plan, lang])
  const M = useMemo(() => (plan && !plan.fail ? measure(plan.coords.safe) : null), [plan])
  const places = useMemo(() => D.places.safe.map((p) => ({ ...p, open: isOpen(p, H), hl: !!plan?.along?.has(p.id) })), [D, H, plan, pver])

  useEffect(() => { document.querySelector('.tabbody')?.scrollTo({ top: 0 }) }, [tab])
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      if (onb >= 0) { setOnb(-1); try { localStorage.setItem('umida-onb', '1') } catch { /* */ } }
      else if (modal?.type === 'count') { setModal(null); toast(t.sosCancelled) }
      else if (modal) setModal(null)
      else if (pending) setPending(null)
      else if (placeCard) setPlaceCard(null)
      else if (fw) { setFw(null); history.replaceState(null, '', location.pathname) }
      else if (mode !== 'explore') setMode('explore')
    }
    addEventListener('keydown', onKey); return () => removeEventListener('keydown', onKey)
  })
  // На телефоне тост сверху, под шапкой или карточкой навигации — чтобы не закрывать кнопки панели
  const [toastTop, setToastTop] = useState(null)
  const toastId = useRef(0)
  const toast = (m) => {
    if (matchMedia('(max-width: 860px)').matches) { const el = document.querySelector('.navbar') || document.querySelector('header.top'); setToastTop(el ? Math.round(el.getBoundingClientRect().bottom + 8) : 72) } else setToastTop(null)
    setToast(m); clearTimeout(toastId.current); toastId.current = setTimeout(() => setToast(''), Math.max(2600, m.length * 55))
  }
  useEffect(() => { if (!playing) return; const id = setInterval(() => setH((h) => (h + 1) % 24), 800); return () => clearInterval(id) }, [playing])
  // свои контакты при смене языка не трогаем — переводим только список по умолчанию
  useEffect(() => { setContacts((c) => (Object.values(T).some((v) => v.contactsDefault === c) ? T[lang].contactsDefault : c)) }, [lang])

  // «Проводи меня»
  const watchRef = useRef(null); watchRef.current = watch
  const navRef = useRef(null); navRef.current = nav
  useEffect(() => {
    if (!watch?.running) return
    const id = setInterval(() => setWatch((w) => {
      if (!w?.running) return w
      const now = Date.now()
      // демо-навигация стоит, пока вкладка скрыта, — таймер стоит вместе с ней; настоящий таймер идёт по часам,
      // даже если телефон усыпил страницу
      const dt = w.rate === SIM ? (document.hidden ? 0 : 1) : (now - (w.at || now)) / 1000
      return { ...w, at: now, left: Math.max(0, w.left - dt * (w.rate || (w.fast ? 60 : 1))) }
    }), 1000)
    return () => clearInterval(id)
  }, [watch?.running])
  useEffect(() => { if (watch?.running && watch.left <= 0) { setWatch(null); sendAlert('watch') } }, [watch?.left])

  // src — откуда взята точка: показываем её в сигнале, чтобы примерное место не выглядело точным
  const curPos = () => {
    const w = watchRef.current, n = navRef.current
    if (n?.pos) return { lat: n.pos.lat, lng: n.pos.lng, src: n.gps ? 'gps' : 'route' }
    if (w && M) return { ...M.at(M.total * (1 - w.left / w.total)), src: 'route' }
    if (A) return { lat: A.lat, lng: A.lng, src: 'a' }
    return { lat: 41.3111, lng: 69.2797, src: 'demo' }
  }
  const [, fwTick] = useState(0)
  useEffect(() => { if (!fw) return; const id = setInterval(() => fwTick((n) => n + 1), 2000); return () => clearInterval(id) }, [!!fw])
  const me = nav?.pos || (watch ? curPos() : (fw && M ? M.at(M.total * followFrac(fw)) : (alerts.length ? alerts[0].pos : null)))
  const contactList = contacts.split(',').map((s) => s.trim()).filter(Boolean)
  const nearestOpen = (pos) => {
    let best = null, bd = Infinity
    for (const p of D.places.safe) { if (!isOpen(p, H)) continue; const d = D.dkm(pos.lat, pos.lng, p.lat, p.lng); if (d < bd) { bd = d; best = p } }
    return { p: best, m: bd * 1000 }
  }
  // Уточняем точку сигнала по GPS. Скрытый SOS не должен показать запрос разрешения — только если доступ уже выдан
  const patchAlert = (id, v) => setAlerts((x) => x.map((y) => (y.id === id ? { ...y, ...v } : y)))
  async function locateAlert(a) {
    if (a.pos.src === 'gps' || !navigator.geolocation) return
    if (a.kind === 'hidden') {
      try { if ((await navigator.permissions.query({ name: 'geolocation' })).state !== 'granted') return } catch { return }
    }
    patchAlert(a.id, { wait: true })
    navigator.geolocation.getCurrentPosition((g) => {
      const pos = { lat: g.coords.latitude, lng: g.coords.longitude, src: 'gps' }, inCity = D.cellAt(pos.lat, pos.lng) >= 0
      patchAlert(a.id, { pos, near: inCity ? nearestOpen(pos) : { p: null }, wait: false })
      if (inCity) setFlyTo({ lat: pos.lat, lng: pos.lng, zoom: 15 })
    }, () => patchAlert(a.id, { wait: false }), { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 })
  }
  function sendAlert(kind) {
    const pos = curPos(), n = nearestOpen(pos)
    const a = { id: Date.now() + Math.random(), kind, pos, near: n, time: tashkentTime(), to: contactList }
    setAlerts((x) => [a, ...x]); setFlyTo({ lat: pos.lat, lng: pos.lng, zoom: 15 })
    if (kind === 'hidden') toast(SX[lang].hiddenSent); else setModal({ type: 'sent', id: a.id })
    locateAlert(a)
    if (hRec && kind !== 'watch' && navigator.mediaDevices?.getUserMedia && window.MediaRecorder) {
      setAlerts((x) => x.map((y) => (y.id === a.id ? { ...y, rec: 'on' } : y)))
      recordAudio(30).then((url) => setAlerts((x) => x.map((y) => (y.id === a.id ? { ...y, rec: url } : y))))
        .catch(() => { setAlerts((x) => x.map((y) => (y.id === a.id ? { ...y, rec: null } : y))); toast(SX[lang].recNo) })
    }
  }
  const sosRef = useRef(); sosRef.current = sendAlert
  const onHiddenSos = useCallback((k) => sosRef.current(k), [])
  useHiddenSos(onHiddenSos, hVoice, lang)
  const sos = () => setModal({ type: 'count', n: 3 })
  useEffect(() => {
    if (modal?.type !== 'count') return
    const id = setTimeout(() => { if (modal.n > 1) setModal({ type: 'count', n: modal.n - 1 }); else sendAlert('sos') }, 1000)
    return () => clearTimeout(id)
  }, [modal])
  const startWatch = (minutes = wmin, rate) => { setWatch({ total: minutes * 60, left: minutes * 60, fast, rate, running: true, startedAt: Date.now(), at: Date.now() }); toast(fmt(t.watchOn, { c: contactList.join(', ') })) }

  // ---------------------------------------------------------------- Навигация
  const walkMin = (m) => Math.max(1, Math.round(m / 80)) // 4,8 км/ч
  const startNav = () => {
    if (!M) return
    askNotify()
    const begin = (gps) => {
      setNav({ m: 0, pos: M.at(0), gps, off: 0, h: H, view, t0: Date.now() })
      const minutes = Math.ceil((walkMin(M.total) + 5) / 5) * 5
      startWatch(minutes, gps ? 1 : SIM)
      setFlyTo({ ...M.at(0), zoom: 16.5, ease: true })
    }
    if (!navigator.geolocation) return begin(false)
    navigator.geolocation.getCurrentPosition((p) => {
      const pos = { lat: p.coords.latitude, lng: p.coords.longitude }
      begin(M.project(pos).off < 300)
    }, () => begin(false), { enableHighAccuracy: true, timeout: 5000 })
  }
  const stopNav = (arrived) => {
    setNav(null); setWatch(null)
    toast(arrived ? t.arrivedNav : t.navStopped)
  }
  // демо: двигаемся по маршруту; GPS: следим за позицией
  useEffect(() => {
    if (!nav || !M) return
    if (!nav.gps) {
      const id = setInterval(() => setNav((n) => {
        if (!n || document.hidden) return n // демо-движение на паузе, пока вкладка скрыта
        const m = Math.min(M.total, n.m + 1.35 * SIM * 0.5)
        return { ...n, m, pos: M.at(m) }
      }), 500)
      return () => clearInterval(id)
    }
    const wid = navigator.geolocation.watchPosition((p) => {
      const pos = { lat: p.coords.latitude, lng: p.coords.longitude }, pr = M.project(pos)
      setNav((n) => (n ? { ...n, pos, m: pr.m, off: pr.off } : n))
    }, () => {}, { enableHighAccuracy: true })
    return () => navigator.geolocation.clearWatch(wid)
  }, [nav?.gps, !!nav, M])
  useEffect(() => { if (nav && M && nav.m >= M.total - 15) stopNav(true) }, [nav?.m])
  useEffect(() => { if (nav?.pos) setFlyTo({ ...nav.pos, zoom: 16.5, ease: true, padTop: document.querySelector('.navbar')?.offsetHeight || 0 }) }, [nav?.pos?.lat, nav?.pos?.lng])
  // после появления карточки навигации, чтобы тост встал под ней, а не поверх подсказки
  useEffect(() => { if (nav) toast(nav.gps ? t.navGps : t.navSim) }, [!!nav])
  // Чек-ины «Ты в порядке?»
  const ciRef = useRef(null); ciRef.current = ci
  const modalRef = useRef(null); modalRef.current = modal
  const gxRef = useRef(gx); gxRef.current = gx
  useEffect(() => {
    if (!ci) return
    const id = setInterval(() => {
      const c = ciRef.current, now = Date.now(); if (!c) return
      if (modalRef.current) { if (c.ask || now >= c.next) setCi({ ...c, ask: null, next: now + 15e3 }); return } // открыт SOS/другое окно — спросим позже
      const g = gxRef.current
      if (!c.ask && now >= c.next) { setCi({ ...c, ask: now + CI_REPLY * 1000 }); navigator.vibrate?.([300, 200, 300]); notify(g.ciAsk, fmt(g.ciAskSub, { n: CI_REPLY })) }
      else if (c.ask && now >= c.ask) { setCi({ ...c, ask: null, next: now + c.every * c.unit }); sosRef.current('checkin') }
    }, 500)
    return () => clearInterval(id)
  }, [!!ci])
  // Предупреждение о зоне высокого риска: точка ≈ 80 м впереди по маршруту и (с GPS) фактическое место,
  // если человек сошёл с маршрута или идёт своим путём
  const zoneSeen = useRef(new Set())
  useEffect(() => {
    if (!nav || !M) { zoneSeen.current = new Set(); return }
    const pts = [M.at(Math.min(M.total, nav.m + 80))]
    if (nav.gps && nav.pos) pts.unshift(nav.pos)
    const v0 = nav.view || view
    for (const pt of pts) {
      const i = D.cellAt(pt.lat, pt.lng)
      if (i < 0 || zoneSeen.current.has(i)) continue
      const v = v0.idx[i]
      if (levelOf(v) < 2) continue // «Высокий» и выше — та же шкала, что в легенде
      const now = Date.now()
      if (now - (zoneSeen.current.lastT ?? 0) < 60e3) return // не чаще раза в минуту
      zoneSeen.current.add(i); zoneSeen.current.lastT = now
      const n = nearestOpen(pt), st = G?.streetAt ? streetName(G.streetAt(pt), lang) : ''
      setZone({ i, v: Math.round(v * 100), street: st, safe: n.p, safeM: n.m, pos: pt, here: pt === nav.pos })
      navigator.vibrate?.([200, 100, 200]); notify(gx.zoneNotif, fmt(gx.zoneText, { v: Math.round(v * 100), st: st ? ` · ${st}` : '' }))
      return
    }
  }, [nav?.m, nav?.pos?.lat, nav?.pos?.lng])
  useEffect(() => { if (!nav) setZone(null) }, [!!nav])
  const reroute = () => { if (nav?.pos) { setA(nav.pos); setNav((n) => ({ ...n, m: 0, off: 0 })) } }
  const lead = plan?.coords ? D.dkm(plan.coords.safe[0][1], plan.coords.safe[0][0], plan.coords.safe[1][1], plan.coords.safe[1][0]) * 1000 : 0

  // Клики по карте
  const HINTS = { pickA: t.pickA, pickB: t.pickB, mark: t.scaryHint, chatpick: t.chatPickHint }
  const onMapClick = ({ lat, lng }) => {
    setPlaceCard(null)
    if (nav) return
    if (mode === 'pickA') { setA({ lat, lng }); setMode(B ? 'explore' : 'pickB'); return }
    if (mode === 'pickB') { setB({ lat, lng }); setMode('explore'); if (A) setFlyTo({ bounds: [[Math.min(A.lng, lng), Math.min(A.lat, lat)], [Math.max(A.lng, lng), Math.max(A.lat, lat)]] }); return }
    if (mode === 'chatpick') { setMapPick({ lat, lng }); setMode('explore'); setTab('report'); return }
    const i = D.cellAt(lat, lng)
    if (mode === 'mark') { setPending({ lat: +lat.toFixed(4), lng: +lng.toFixed(4) }); setMode('explore'); return }
    if (i >= 0) { setSelected(i); if (tab !== 'route' && tab !== 'safe') setTab('map'); document.querySelector('.tabbody')?.scrollTo({ top: 0, behavior: 'smooth' }) }
  }
  // в режимах выбора точки тап по месту «Call Umida» работает как тап по карте
  const onPlaceClick = (id) => { const p = D.places.safe[id]; if (mode !== 'explore' || nav) return onMapClick({ lat: p.lat, lng: p.lng }); setPcEdit(false); setPlaceCard(p) }
  // Геолокация используется только локально, в браузере, для точки A — никуда не отправляется
  const locate = () => {
    const fallback = (e) => { setA({ lat: 41.3111, lng: 69.2797 }); setMode(B ? 'explore' : 'pickB'); toast(e?.code === 1 ? t.geoDenied : t.geoFallback) }
    if (!navigator.geolocation) return fallback()
    navigator.geolocation.getCurrentPosition((p) => {
      const pos = { lat: p.coords.latitude, lng: p.coords.longitude }
      if (D.cellAt(pos.lat, pos.lng) < 0) return fallback()
      setA(pos); setFlyTo({ ...pos, zoom: 15 }); setMode(B ? 'explore' : 'pickB')
    }, fallback, { enableHighAccuracy: true, timeout: 8000 })
  }
  // «Где укрыться»: маршрут к ближайшему открытому месту «Call Umida» от текущей точки
  const toNearestSafe = () => {
    const go = (pos) => { const n = nearestOpen(pos); if (!n.p) return; setNav(null); setA({ ...pos, label: t.myPlace }); setB({ lat: n.p.lat, lng: n.p.lng, label: placeName(n.p, lang) }); setTab('route'); setFlyTo({ bounds: [[Math.min(pos.lng, n.p.lng), Math.min(pos.lat, n.p.lat)], [Math.max(pos.lng, n.p.lng), Math.max(pos.lat, n.p.lat)]] }) }
    const fb = (e) => { toast(e?.code === 1 ? t.geoDenied : t.geoFallback); go(A || { lat: 41.3111, lng: 69.2797 }) }
    if (!navigator.geolocation) return fb()
    navigator.geolocation.getCurrentPosition((p) => { const pos = { lat: p.coords.latitude, lng: p.coords.longitude }; D.cellAt(pos.lat, pos.lng) < 0 ? fb() : go(pos) }, fb, { enableHighAccuracy: true, timeout: 5000 })
  }
  const runDemo = (d) => { const [na, nb] = d.name[lang].replace(/ \(.*\)$/, '').split(' → '); setNav(null); setA({ ...d.A, label: na }); setB({ ...d.B, label: nb }); if (d.night) setH(22); setMode('explore'); setFlyTo({ bounds: [[Math.min(d.A.lng, d.B.lng), Math.min(d.A.lat, d.B.lat)], [Math.max(d.A.lng, d.B.lng), Math.max(d.A.lat, d.B.lat)]] }) }

  const routesForMap = useMemo(() => (plan?.coords ? (nav ? { safe: plan.coords.safe } : plan.coords) : null), [plan, !!nav])
  const daychip = dark >= 0.85 ? t.night : dark > 0 ? t.dusk : t.day

  return (
    <div className="app">
      <header className="top">
        <div className="logo">
          <div className="mark"><svg width="18" height="18" viewBox="0 0 24 24"><path d="M12 2l8 3v6c0 5-3.5 9.5-8 11-4.5-1.5-8-6-8-11V5z" fill="#fff" /></svg></div>
          <div><b>Umida</b><small>{t.tagline}</small></div>
        </div>
        <span className="demo" title={t.demoTitle}>{t.demo}</span>
        <div className="langs" role="group" aria-label={t.lang}>
          {['ru', 'uz'].map((l) => <button key={l} lang={l} className={lang === l ? 'on' : ''} aria-pressed={lang === l} aria-label={l === 'ru' ? 'Русский' : "O'zbekcha"} onClick={() => setLang(l)}>{l.toUpperCase()}</button>)}
        </div>
        <div className="hourbar">
          <button className="iconbtn" onClick={() => setPlaying((p) => !p)} title={t.play} aria-label={t.play}>
            <svg width="14" height="14" viewBox="0 0 24 24"><path d={playing ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M7 4l13 8-13 8z'} fill="#5b3cc4" /></svg>
          </button>
          <span className="hourlabel">{pad(H)}</span>
          <input type="range" min="0" max="23" value={H} onChange={(e) => setH(+e.target.value)} aria-label={t.hourLabel} aria-valuetext={pad(H)} />
          <span className={'daychip' + (dark >= 0.85 ? ' night' : '')}>{daychip}</span>
          {H !== tashkentHour() && <button className="btn mini" onClick={() => setH(tashkentHour())}>{t.nowBtn}</button>}
        </div>
        <button className="iconbtn help" onClick={() => setOnb(0)} title={t.help} aria-label={t.help}>?</button>
      </header>

      <aside className="panel">
        <nav className="tabs" role="tablist">
          {Object.entries(t.tabs).map(([k, v]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{v}</button>)}
        </nav>
        <div className="tabbody">
          {tab === 'map' && <MapTab {...{ G, D, t, ft, view, H, selected, mode, setMode, userReports, setUserReports, lang, setTab, setFlyTo }} />}
          {tab === 'report' && <ReportChat {...{ D, G, t, lang, nowH: tashkentHour(), chat, setChat, setFlyTo, setMode, mapPick, setMapPick, toast, sos, addReport: (r) => { if (!(r.h >= 0 && r.h < 24)) return; setUserReports((x) => [...x, r]); setH(r.h) } }} />}
          {tab === 'route' && <RouteTab {...{ toNearestSafe, D, G, t, lang, plan, steps, A, B, H, toast, setA, setB, setMode, runDemo, locate, nav, startNav, setFlyTo, lead, watch, escortReal: (m) => startWatch(m, 1), startWatch: (m) => { setTab('safe'); startWatch(m) } }} />}
          <div hidden={tab !== 'safe'}><SafeTab {...{ toNearestSafe, t, lang, contacts, setContacts, watch, setWatch, wmin, setWmin, fast, setFast, startWatch, sos, alerts, toast, contactList, hVoice, setHVoice, hRec, setHRec, onSos: onHiddenSos, ci, setCi, followCan: !!(A && B && M && (watch || nav)), followGet: () => followUrl(A, B, watch?.startedAt || Date.now(), M ? walkMin(M.total) * 60 : 900, H) }} /></div>
          {tab === 'police' && <PoliceTab {...{ G, userReports, D, delta, t, ft, view, H, hourly, setH, lang, toast, focus: (i) => { setSelected(i); setFlyTo({ lat: D.cells.lat[i], lng: D.cells.lng[i], zoom: 14.5 }) } }} />}
        </div>
      </aside>

      <div className="mapwrap">
        <MapView D={D} view={view} night={dark >= 0.85} selected={selected} routes={routesForMap} places={places} reports={userReports}
          A={A} B={B} me={me} onMapClick={onMapClick} onPlaceClick={onPlaceClick} flyTo={flyTo} crosshair={mode !== 'explore'} />
        {HINTS[mode] && !nav && <div className="hint">{HINTS[mode]}</div>}
        {nav && M && <NavBar {...{ t, lang, nav, M, steps, lead, watch, contactList, stopNav, reroute, walkMin }} />}
        {zone && <ZoneAlert x={gx} z={zone} fmtD={fmtD} placeName={(p) => placeName(p, lang)} onClose={() => setZone(null)} onGo={() => { const z = zone; setZone(null); stopNav(false); setA({ ...z.pos, label: t.myPlace }); setB({ lat: z.safe.lat, lng: z.safe.lng, label: placeName(z.safe, lang) }); setTab('route') }} />}
        {fw && !nav && <FollowBanner x={gx} fw={fw} onClose={() => { setFw(null); history.replaceState(null, '', location.pathname) }} />}
        {placeCard && (
          <div className="placecard">
            <button className="x" onClick={() => setPlaceCard(null)} aria-label={t.close}>×</button>
            <b>{placeName(placeCard, lang)}</b>
            <div>{hoursText(placeCard, t, gx)} · <b style={{ color: isOpen(placeCard, H) ? '#157a4b' : '#c81e36' }}>{isOpen(placeCard, H) ? t.openNow : t.closedNow}</b></div>
            <small>{t.placeDesc}</small>
            {!pcEdit ? <button className="linkbtn small" style={{ display: 'block', marginTop: 6 }} onClick={() => setPcEdit(true)}>🏪 {gx.pcOpen}</button>
              : <PartnerEditor key={placeCard.id} x={gx} p={placeCard} onSave={(v) => { const o = loadPartners(); o[placeCard.id] = v; try { localStorage.setItem('umida-partners', JSON.stringify(o)) } catch { /* */ } applyPartners(D, o); setPver((n) => n + 1); setPcEdit(false); setPlaceCard({ ...D.places.safe[placeCard.id] }); toast(gx.pcSaved) }} />}
          </div>
        )}
        <div className="legend">
          <b>{t.legend}</b>
          <div className="grad" />
          <div className="ends"><span>{t.low}</span><span>{t.high}</span></div>
          <div className="sp"><span className="dot" /> {t.legendPlace}</div>
        </div>
        <button className="fab" onClick={sos} aria-label="SOS">SOS</button>
      </div>

      {ci?.ask && <CheckInAsk x={gx} ci={ci} onOk={() => { setCi((c) => ({ ...c, ask: null, next: Date.now() + c.every * c.unit })); toast(fmt(gx.ciOkToast, { m: ci.every, u: ci.unit === 1000 ? gx.sec : gx.min })) }} onHelp={() => { setCi((c) => ({ ...c, ask: null, next: Date.now() + c.every * c.unit })); sos() }} />}
      {modal && <Modal {...{ modal: modal.id ? { ...modal, alert: alerts.find((a) => a.id === modal.id) } : modal, setModal, t, lang, contactList, toast, D, H, onToSafe: (a) => { setA(a.pos); setB({ lat: a.near.p.lat, lng: a.near.p.lng }); setModal(null); setTab('route') } }} />}
      {onb >= 0 && <Onboarding {...{ t, onb, setOnb }} />}
      {pending && (
        <div className="modal" role="dialog" aria-modal="true" aria-label={t.catTitle} onClick={(e) => e.target === e.currentTarget && setPending(null)}>
          <div className="box">
            <h2>{t.catTitle}</h2>
            <p className="muted">{t.catHint}</p>
            <div className="cats">
              {t.cats.map((c, k) => <button key={k} className="btn" onClick={() => { setUserReports((r) => [...r, { ...pending, h: H, c: k, ts: Date.now() }]); setPending(null); toast(t.scaryDone) }}>{c}</button>)}
            </div>
            <button className="btn block" style={{ marginTop: 10 }} onClick={() => setPending(null)}>{t.cancel}</button>
            <p className="priv"><Shield />{t.privacy}</p>
          </div>
        </div>
      )}
      <div className={'toast' + (toastMsg ? ' on' : '') + (toastTop != null ? ' top' : '')} style={toastTop != null ? { top: toastTop } : undefined} role="status">{toastMsg}</div>
    </div>
  )
}

/* ------------------------------------------------------------------ Карта */
function MapTab({ G, D, t, ft, view, H, selected, mode, setMode, userReports, setUserReports, lang, setTab, setFlyTo }) {
  const m = D.meta, gx = GX[lang]
  const center = selected >= 0 ? { lat: D.cells.lat[selected], lng: D.cells.lng[selected] } : { lat: 41.3111, lng: 69.2797 }
  const feed = useMemo(() => feedItems(D, userReports, center), [D, userReports, selected])
  return (
    <section>
      <h2>{t.mapTitle}</h2>
      <p className="muted">{t.mapIntro}</p>
      {selected < 0 ? <div className="card soft"><b>{t.pickCell}</b><p className="muted" style={{ margin: '4px 0 0' }}>{t.pickCellHint}</p></div>
        : <Explain {...{ D, G, t, ft, view, H, i: selected, lang }} />}
      <button className="btn block tellbtn" onClick={() => setTab('report')}>💬 {t.tellBtn}</button>
      <div className="row">
        <button className={'btn' + (mode === 'mark' ? ' on' : '')} onClick={() => setMode(mode === 'mark' ? 'explore' : 'mark')}>
          <svg width="14" height="14" viewBox="0 0 24 24"><path d="M12 2a7 7 0 00-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 00-7-7z" fill="none" stroke="currentColor" strokeWidth="2" /></svg>{t.scary}
        </button>
        {userReports.length > 0 && <span className="muted">{fmt(t.myReports, { n: userReports.length })} <button className="linkbtn" onClick={() => setUserReports([])}>{t.clearReports}</button></span>}
      </div>
      <Feed x={gx} items={feed} cats={t.cats} point={selected >= 0} fmtD={fmtD} onPick={(r) => setFlyTo({ lat: r.lat, lng: r.lng, zoom: 16 })} street={(r) => (G?.streetAt ? streetName(G.streetAt(r), lang) : '')} />
      <p className="priv"><Shield />{t.privacy}</p>
      <details>
        <summary>{t.howTitle}</summary>
        <p>{t.how0}</p>
        <p>{fmt(t.how1, { rows: m.n_rows.toLocaleString('ru-RU'), trees: m.n_trees, auc: m.auc })}</p>
        <p>{t.how2}</p>
        <p>{t.how3}</p>
      </details>
    </section>
  )
}

function Explain({ D, G, t, ft, view, H, i, lang }) {
  const hr = D.risk[H], keys = D.meta.features.map((f) => f.key)
  const delta = view.z[i] - hr.logit[i]
  const contrib = keys.map((k, j) => ({ k, v: hr.shap[j][i] + (k === 'reports' ? delta : 0) }))
  const mx = Math.max(0.8, ...contrib.map((c) => Math.abs(c.v)))
  const v = view.idx[i], lv = levelOf(v), dark = D.meta.dark[H]
  const sp = D.places.safe[hr.safe_id[i]]
  const raw = {
    light: dark === 0 ? t.lightDay : `${Math.round(hr.light[i] * 100)}% ${t.lit}`,
    people: `≈ ${hr.people[i]} ${t.ppl}`,
    stop_m: `${loc(D.places.stations[D.cells.stop_idx[i]].name, lang)} — ${fmtD(D.cells.stop_m[i])}`,
    reports: `${t.reportsNear}: ${D.cells.reports[i].toFixed(1)}`,
    safe_m: sp ? `${placeName(sp, lang)} — ${fmtD(hr.safe_m[i])}` : t.none,
  }
  const top = contrib.slice().sort((a, b) => b.v - a.v)[0]
  return (
    <div className="card soft">
      <div className="row between"><b>{(G?.streetAt && streetName(G.streetAt({ lat: D.cells.lat[i], lng: D.cells.lng[i] }), lang)) || (D.cells.area[i] ? loc(D.cells.area[i], lang) : fmt(t.near, { s: loc(D.places.stations[D.cells.stop_idx[i]].name, lang) })).replace(/^./, (c) => c.toUpperCase())} · {pad(H)}</b><span className="pill" style={{ background: LEVEL_COLORS[lv] }}>{t.levels[lv]}</span></div>
      <div className="riskbig"><b>{Math.round(v * 100)}</b><span className="muted">/100 {t.riskIndex}<br />{t.cityAvg}: {Math.round(view.avg * 100)}</span></div>
      <h3>{t.contrib}</h3>
      {contrib.map((c) => {
        const w = (Math.abs(c.v) / mx) * 50, pos = c.v > 0
        return (
          <div className="fbar" key={c.k}>
            <div className="nm">{ft[c.k].name}<small>{raw[c.k]}</small></div>
            <div className="track"><div className="fill" style={pos ? { left: '50%', width: w + '%', background: '#e0503a' } : { right: '50%', width: w + '%', background: '#1f9d63' }} /></div>
            <div className="v" title={`SHAP ${c.v.toFixed(2)}`} style={{ color: Math.abs(c.v) < 0.1 ? '#6b6785' : pos ? '#c0392b' : '#1f9d63' }}>{t.effect[c.v < -0.5 ? 0 : c.v < -0.1 ? 1 : c.v <= 0.1 ? 2 : c.v <= 0.5 ? 3 : 4]}</div>
          </div>
        )
      })}
      <p className="muted small">{t.contribNote}</p>
      {top.v > 0.15 && <div className="card" style={{ marginBottom: 0 }}><b>{t.recommended}</b> {ft[top.k].action}</div>}
    </div>
  )
}

/* --------------------------------------------------------------- Маршрут */
function RouteTab({ toNearestSafe, D, G, t, lang, plan, steps, A, B, H, toast, setA, setB, setMode, runDemo, locate, nav, startNav, setFlyTo, lead, startWatch, watch, escortReal }) {
  const [escort, setEscort] = useState(true)
  const resRef = useRef(null)
  const mins = (m) => Math.max(1, Math.round(m / 80))
  const eta = (m) => arriveAt(H, mins(m))
  let res = null
  if (!G && A && B) res = <div className="card soft">{t.streetsLoading}</div>
  else if (plan?.fail) res = <div className="card soft">{t.noRoute}</div>
  else if (plan) {
    const { S, Q } = plan, sm = S.len * 1000 + lead, qm = Q.len * 1000 + lead
    const dm = mins(sm) - mins(qm), red = Q.avg > 0 ? Math.round((1 - S.avg / Q.avg) * 100) : 0
    const via = plan.viaP
    res = (
      <>
        <div className="card soft">
          <div className="muted small b">{fmt(t.asOf, { h: pad(H) })}</div>
          <div className="delta">{dm > 0 ? '+' + dm : dm} {t.min}, {lang === 'ru' ? 'риск' : 'xavf'} {red > 0 ? '−' + red : red < 0 ? '+' + -red : 0}%</div>
          <div className="muted">{t.vsShort}</div>
          {red < 5 && <div className="small" style={{ marginTop: 4 }}>✓ {t.shortOk}</div>}
        </div>
        <div className="cmp">
          <div className="c safe"><span className="lbl"><span className="sw" style={{ background: '#5b3cc4' }} />{t.safeRoute}</span><b>{mins(sm)} {t.min}</b>
            <span className="muted">{fmtD(sm)} · {t.avgRisk} {Math.round(S.avg * 100)}<br />{t.maxRisk} {Math.round(S.max * 100)}</span></div>
          <div className="c"><span className="lbl"><span className="sw dash" />{t.shortRoute}</span><b>{mins(qm)} {t.min}</b>
            <span className="muted">{fmtD(qm)} · {t.avgRisk} {Math.round(Q.avg * 100)}<br />{t.maxRisk} {Math.round(Q.max * 100)}</span></div>
        </div>
        {via && <p><b>{t.via}</b> {placeName(via, lang)} ({hoursText(via, t, GX[lang])})</p>}
        <button className="btn primary block big" onClick={startNav} disabled={!!nav}>▶ {t.startNav} · {t.arriveAt} {eta(sm)}</button>
        <div className="row" style={{ marginTop: 8 }}>
          <button className="btn grow" onClick={() => startWatch(Math.ceil((mins(sm) + 5) / 5) * 5)}>{t.sharedOnly}</button>
          <button className="btn grow" onClick={async () => {
            const url = `${location.origin}${location.pathname}#a=${A.lat.toFixed(5)},${A.lng.toFixed(5)}&b=${B.lat.toFixed(5)},${B.lng.toFixed(5)}&h=${H}`
            try { if (navigator.share) { await navigator.share({ title: 'Umida', text: t.shareText, url }); return } await navigator.clipboard.writeText(url); toast(t.copied) } catch { toast(url) }
          }}>🔗 {t.share}</button>
        </div>
        <div className="card ext">
          <b>{t.extTitle}</b>
          <div className="row" style={{ marginTop: 8 }}>
            {['yandex', 'google'].map((k) => (
              <a key={k} className="btn grow" href={extUrl(k, A, B, steps)} target="_blank" rel="noopener noreferrer"
                onClick={() => { if (escort && !watch) { escortReal(Math.ceil((mins(sm) + 10) / 5) * 5); toast(t.extEscortOn) } }}>
                {k === 'yandex' ? t.extYandex : t.extGoogle}
              </a>
            ))}
          </div>
          <label className="small" style={{ marginTop: 8, display: 'flex', gap: 8, alignItems: 'flex-start' }}><input type="checkbox" style={{ marginTop: 3, flex: 'none' }} checked={escort} onChange={(e) => setEscort(e.target.checked)} /> {t.extEscort}</label>
          <p className="muted small" style={{ margin: '6px 0 0' }}>{t.extNote}</p>
        </div>
        <h3>{t.steps}</h3>
        <ol className="steps">
          {steps.map((st, k) => (
            <li key={k} className={st.place ? 'place' : st.arrive ? 'arrive' : ''} onClick={() => st.lat && setFlyTo({ lat: st.lat, lng: st.lng, zoom: 17 })}>
              <span className="ic">{st.icon}</span>
              <span className="tx"><b>{st.text}</b>{st.street && <span className="st">{st.street}</span>}</span>
              {st.len > 0 && <span className="d">{fmtD(st.len)}</span>}
            </li>
          ))}
        </ol>
        <p className="muted small">{fmt(t.alongRoute, { n: plan.along.size })} · © OpenStreetMap</p>
      </>
    )
  }
  return (
    <section>
      <h2>{t.routeTitle}</h2>
      <p className="muted">{t.routeIntro}</p>
      <div className="card">
        <PlaceSearch {...{ D, G, t, lang, label: 'A', color: '#0b7a4f', value: A, placeholder: t.searchFrom, onPick: (p) => { setA(p); setFlyTo({ ...p, zoom: 15 }) }, onMap: () => setMode('pickA'), locate, onClear: () => setA(null) }} />
        <PlaceSearch {...{ D, G, t, lang, label: 'B', color: '#d7263d', value: B, placeholder: t.searchTo, onPick: (p) => { setB(p); if (A) setFlyTo({ bounds: [[Math.min(A.lng, p.lng), Math.min(A.lat, p.lat)], [Math.max(A.lng, p.lng), Math.max(A.lat, p.lat)]] }); else setFlyTo({ ...p, zoom: 15 }) }, onMap: () => setMode('pickB'), onClear: () => setB(null) }} />
      </div>
      <button className="btn block" style={{ marginBottom: 8 }} onClick={toNearestSafe}>🛡 {t.nearestSafe}</button>
      <div className="row">{DEMOS.map((d, k) => <button key={k} className="btn" onClick={() => { runDemo(d); setTimeout(() => resRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 400) }}>{t.demoRoute} 22:00: {d.name[lang]}</button>)}</div>
      <div ref={resRef}>{res}</div>
    </section>
  )
}

// Промежуточные точки безопасного маршрута для внешних карт: место «Call Umida» + главные повороты, по порядку
function waypoints(steps, max) {
  const place = steps.filter((s) => s.place)
  const turns = steps.filter((s) => !s.place && !s.arrive && s.at > 0 && /[→←↩]/.test(s.icon) && s.lat)
  const total = steps[steps.length - 1]?.at || 1
  const pick = []
  const slots = Math.max(0, max - place.length)
  for (let k = 1; k <= slots && turns.length; k++) {
    const target = (total * k) / (slots + 1)
    let best = null
    for (const s of turns) if (!pick.includes(s) && (!best || Math.abs(s.at - target) < Math.abs(best.at - target))) best = s
    if (best) pick.push(best)
  }
  return [...pick, ...place].sort((a, b) => a.at - b.at).map((s) => `${s.lat.toFixed(5)},${s.lng.toFixed(5)}`)
}
function extUrl(kind, A, B, steps) {
  const a = `${A.lat.toFixed(5)},${A.lng.toFixed(5)}`, b = `${B.lat.toFixed(5)},${B.lng.toFixed(5)}`
  if (kind === 'yandex') return `https://yandex.uz/maps/?rtext=${[a, ...waypoints(steps, 6), b].join('~')}&rtt=pd`
  return `https://www.google.com/maps/dir/?api=1&origin=${a}&destination=${b}&travelmode=walking&waypoints=${encodeURIComponent(waypoints(steps, 3).join('|'))}`
}

function PlaceSearch({ D, G, t, lang, label, color, value, placeholder, onPick, onMap, locate, onClear }) {
  const [q, setQ] = useState(''), [open, setOpen] = useState(false)
  const shown = value ? (value.label || `${value.lat.toFixed(4)}, ${value.lng.toFixed(4)}`) : ''
  // названия улиц на языке интерфейса + ключ поиска: кириллица и латиница, с апострофами и без
  const streets = useMemo(() => (G ? G.names.map((n, k) => ({ k, name: streetName(n, lang), key: norm(n) + ' ' + norm(streetName(n, lang)) })) : []), [G, lang])
  const results = useMemo(() => {
    const s = norm(q.trim().replace(/^(метро|metro)\s+/i, '')); if (s.length < 2) return []
    const out = []
    for (const st of D.places.stations) { const n = loc(st.name, lang); if ((norm(n) + ' ' + norm(st.name)).includes(s)) out.push({ ic: 'Ⓜ', name: n, sub: t.metro, lat: st.lat, lng: st.lng }) }
    for (const p of D.places.safe) { const n = placeName(p, lang); if (norm(n).includes(s)) out.push({ ic: '🛡', name: n, sub: 'Call Umida', lat: p.lat, lng: p.lng }) }
    for (const st of streets) { if (out.length >= 40) break; if (st.key.includes(s) && G.namePt[st.k]) out.push({ ic: '🛣', name: st.name, sub: '', ...G.namePt[st.k] }) }
    return out.slice(0, 7)
  }, [q, D, streets, lang])
  return (
    <div className="psearch">
      <b className="pl" style={{ color }}>{label}</b>
      <div className="pin-in">
        <input className="t" value={open ? q : shown} placeholder={placeholder} onFocus={() => { setQ(''); setOpen(true) }} onBlur={() => setTimeout(() => setOpen(false), 150)} onChange={(e) => setQ(e.target.value)} aria-label={placeholder} />
        {open && (results.length > 0 || locate || q.trim().length > 1) && (
          <div className="sugg">
            {locate && <button onMouseDown={(e) => e.preventDefault()} onClick={() => { setOpen(false); locate() }}><span>📍</span><b>{t.myPlace}</b></button>}
            {results.map((r, k) => <button key={k} onMouseDown={(e) => e.preventDefault()} onClick={() => { setOpen(false); onPick({ lat: r.lat, lng: r.lng, label: r.name }) }}><span>{r.ic}</span><b>{r.name}</b><small>{r.sub}</small></button>)}
            {q.trim().length > 1 && !results.length && <p className="muted small" style={{ margin: 0, padding: '8px 12px' }}>{t.noFound}</p>}
          </div>
        )}
      </div>
      <button className="btn" onClick={onMap} title={t.onMap}>{t.onMap}</button>
      {value && <button className="btn x" onClick={onClear} aria-label={t.clear}>×</button>}
    </div>
  )
}

function NavBar({ t, lang, nav, M, steps, lead, watch, contactList, stopNav, reroute, walkMin }) {
  const m = nav.m - lead
  let k = steps.findIndex((s) => s.at > m + 5)
  if (k < 0) k = steps.length - 1
  const next = steps[k], left = M.total - nav.m
  const [voice, setVoice] = useState(() => { try { return localStorage.getItem('umida-voice') !== '0' } catch { return true } })
  const said = useRef('')
  useEffect(() => {
    if (!voice || !window.speechSynthesis || document.hidden) return
    const dist = next.at - m
    const key = k + (dist < 60 ? 'n' : 'f')
    if (said.current === key || (key.endsWith('f') && said.current === k + 'n')) return
    said.current = key
    const txt = next.arrive ? next.text : dist < 60 ? `${next.text}. ${next.street || ''}` : `${fmt(t.inM, { d: fmtD(Math.round(dist / 10) * 10) })}, ${next.text.toLowerCase()}`
    const u = new SpeechSynthesisUtterance(txt.replace(/км/g, 'километра').replace(/ м(?=[\s,.]|$)/g, ' метров'))
    u.lang = lang === 'uz' ? 'uz-UZ' : 'ru-RU'; u.rate = 1.05
    speechSynthesis.cancel(); speechSynthesis.speak(u)
  }, [k, m < next.at - 60, voice])
  useEffect(() => {
    const vis = () => { if (document.hidden) window.speechSynthesis?.cancel() }
    document.addEventListener('visibilitychange', vis)
    return () => { document.removeEventListener('visibilitychange', vis); window.speechSynthesis?.cancel() }
  }, [])
  const toggleVoice = () => { const v = !voice; setVoice(v); if (!v) window.speechSynthesis?.cancel(); try { localStorage.setItem('umida-voice', v ? '1' : '0') } catch { /* */ } }
  // демо идёт в 30 раз быстрее, поэтому прибытие считаем от начала пути; по GPS — от текущего времени
  const eta = nav.gps ? arriveAt(tashkentHour(), walkMin(left)) : arriveAt(nav.h, walkMin(M.total))
  return (
    <div className="navbar">
      <div className="navtop">
        <div className="nic">{next.icon}</div>
        <div className="ntx">
          <div className="nd">{next.arrive ? '' : fmt(t.inM, { d: fmtD(Math.max(0, next.at - m)) })}</div>
          <b>{next.text}</b>{next.street && <div className="ns">{next.street}</div>}
        </div>
      </div>
      {nav.off > 50 && <div className="offr">{t.offRoute} <button className="btn mini" onClick={reroute}>{t.reroute}</button></div>}
      <div className="navbot">
        <span><b>{walkMin(left)} {t.eta}</b> · {fmtD(left)} · {t.arriveAt} {eta}</span>
        <span className="row" style={{ gap: 6 }}>
          <button className="btn mini voicebtn" onClick={toggleVoice} aria-label={t.voice} aria-pressed={voice} title={t.voice}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />{voice ? <><path d="M16.5 8.5a5 5 0 0 1 0 7" /><path d="M19 6a8.5 8.5 0 0 1 0 12" /></> : <path d="M17 9l5 6M22 9l-5 6" />}</svg></button>
          <button className="btn mini" onClick={() => stopNav(false)}>{t.navEnd}</button>
        </span>
      </div>
      {watch && <div className="nw">🛡 {fmt(t.navWatch, { c: contactList.join(', ') || '—' })}</div>}
    </div>
  )
}

function Onboarding({ t, onb, setOnb }) {
  const done = () => { setOnb(-1); try { localStorage.setItem('umida-onb', '1') } catch { /* */ } }
  const [h, p] = t.onb[onb]
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={h} onClick={(e) => e.target === e.currentTarget && done()}>
      <div className="box onb">
        <div className="dots">{t.onb.map((_, k) => <i key={k} className={k === onb ? 'on' : ''} />)}</div>
        <div className="big">{['🗺', '🧭', '🛡'][onb]}</div>
        <h2>{h}</h2>
        <p>{p}</p>
        <div className="row between" style={{ marginTop: 14 }}>
          <button className="btn" onClick={done}>{t.skip}</button>
          <button className="btn primary" onClick={() => (onb < t.onb.length - 1 ? setOnb(onb + 1) : done())}>{onb < t.onb.length - 1 ? t.next : t.go}</button>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------- SOS и «Проводи меня» */
function SafeTab({ toNearestSafe, t, lang, contacts, setContacts, watch, setWatch, wmin, setWmin, fast, setFast, startWatch, sos, alerts, toast, contactList, hVoice, setHVoice, hRec, setHRec, onSos, ci, setCi, followCan, followGet }) {
  const x = SX[lang], gx = GX[lang]
  const mmss = (v, s = Math.ceil(v)) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
  return (
    <section>
      <h2>{t.safeTitle}</h2>
      <p className="muted">{t.safeIntro}</p>
      <label className="f" htmlFor="contacts">{t.contacts}</label>
      <input className="t" id="contacts" value={contacts} onChange={(e) => setContacts(e.target.value)} />
      <div className="card">
        <b>{t.watch}</b>
        <p className="muted" style={{ marginTop: 4 }}>{t.watchIntro}</p>
        {!watch ? (
          <>
            <label className="f" htmlFor="wmin">{t.duration}</label>
            <select className="t" id="wmin" value={wmin} onChange={(e) => setWmin(+e.target.value)}>
              {[5, 10, 15, 20, 30, 45, 60].map((m) => <option key={m} value={m}>{m} {t.min}</option>)}
            </select>
            <label className="row small" style={{ margin: '10px 0' }}><input type="checkbox" checked={fast} onChange={(e) => setFast(e.target.checked)} /> {t.fast}</label>
            <button className="btn primary block" onClick={() => startWatch()}>{t.start}</button>
          </>
        ) : (
          <>
            <div className="timer">{mmss(watch.left)}</div>
            <div className="progress"><div style={{ width: 100 * (1 - watch.left / watch.total) + '%' }} /></div>
            <div className="row" style={{ marginTop: 12 }}>
              <button className="btn primary grow" onClick={() => { setWatch(null); toast(t.arrivedMsg) }}>{t.arrived}</button>
              <button className="btn" onClick={() => { setWatch((w) => ({ ...w, left: w.left + 300, total: w.total + 300 })); toast(t.added5) }}>{t.plus5}</button>
              <button className="btn sos-text" onClick={sos}>SOS</button>
            </div>
          </>
        )}
      </div>
      <button className="btn danger block big" onClick={sos}>{t.sosBig}</button>
      <button className="btn block" style={{ marginTop: 8 }} onClick={toNearestSafe}>🛡 {t.nearestSafe}</button>
      <FollowMeCard x={gx} can={followCan} getUrl={followGet} toast={toast} />
      <CheckInCard x={gx} ci={ci} setCi={setCi} fast={fast} />
      <HoldButton x={x} onSos={onSos} toast={toast} />
      <FakeCall x={x} toast={toast} />
      <HiddenSos x={x} voice={hVoice} setVoice={setHVoice} rec={hRec} setRec={setHRec} />
      {alerts.map((a) => (
        <div className="card" key={a.id}>
          <b>{a.kind === 'watch' ? t.watch : a.kind === 'checkin' ? GX[lang].ciTitle : 'SOS'} · {a.time}</b>
          <Messages a={a} t={t} lang={lang} />
          {a.rec === 'on' && <p className="small rec">● {x.recOn}</p>}
          {a.rec && a.rec !== 'on' && <div className="small" style={{ marginTop: 6 }}>{x.recDone}<audio controls src={a.rec} style={{ width: '100%', marginTop: 4 }} /><a className="linkbtn" href={a.rec} download={`umida-sos-${a.time.replace(':', '-')}.webm`}>⬇ {x.recSave}</a></div>}
        </div>
      ))}
    </section>
  )
}

function Messages({ a, t, lang }) {
  const ll = `${a.pos.lat.toFixed(5)}, ${a.pos.lng.toFixed(5)}`
  const url = `https://www.openstreetmap.org/?mlat=${a.pos.lat.toFixed(5)}&mlon=${a.pos.lng.toFixed(5)}#map=17/${a.pos.lat.toFixed(5)}/${a.pos.lng.toFixed(5)}`
  return a.to.map((c) => (
    <div className="msg" key={c}>
      <div className="from">{fmt(t.tgFor, { c })}</div>
      {a.kind === 'watch' ? t.msgWatch : t.msgSos}{a.kind === 'hold' ? ` (${SX[lang].holdSent})` : a.kind === 'checkin' ? ` (${GX[lang].ciMsg})` : ''}<br />
      {t.msgLoc}: <a href={url} target="_blank" rel="noopener noreferrer">{ll}</a> <small>({a.wait ? t.srcWait : { gps: t.srcGps, route: t.srcRoute, a: t.srcA, demo: t.srcDemo }[a.pos.src]})</small><br />
      {t.msgTime}: {a.time}<br />
      {t.msgSafe}: {a.near.p ? `${placeName(a.near.p, lang)} — ${fmtD(a.near.m)}` : t.none}<br />
      {t.msgCall}
    </div>
  ))
}

function Modal({ modal, setModal, t, lang, contactList, toast, onToSafe }) {
  return (
    <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="modalh" onClick={(e) => { if (e.target === e.currentTarget && modal.type !== 'count') setModal(null) }}>
      <div className="box">
        {modal.type === 'count' ? (
          <>
            <h2 className="center" id="modalh">{t.sosSending}</h2>
            <div className="count" aria-live="assertive">{modal.n}</div>
            <p className="muted center">{fmt(t.sosTo, { c: contactList.join(', ') || '—' })}</p>
            <button className="btn block" autoFocus onClick={() => { setModal(null); toast(t.sosCancelled) }}>{t.cancel}</button>
          </>
        ) : (
          <>
            <h2 id="modalh">{modal.alert.kind === 'watch' ? t.autoSent : t.sosSent}</h2>
            <p className="muted">{t.gotMsg}</p>
            <Messages a={modal.alert} t={t} lang={lang} />
            <div className="row" style={{ marginTop: 10 }}>
              <a className="btn danger" href="tel:102">{t.call102}</a>
              {modal.alert.near.p && <button className="btn primary" onClick={() => onToSafe(modal.alert)}>{t.toSafe}</button>}
              <button className="btn" onClick={() => setModal(null)}>{t.close}</button>
            </div>
            <p className="priv"><Shield />{t.sentOnce}</p>
          </>
        )}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------- Панель ОВД */
function PoliceTab({ G, userReports, D, delta, t, ft, view, H, hourly, setH, lang, toast, focus }) {
  const hr = D.risk[H], keys = D.meta.features.map((f) => f.key)
  const zones = useMemo(() => {
    const order = Array.from({ length: D.N }, (_, i) => i).sort((a, b) => view.z[b] - view.z[a])
    // Разнообразие: не больше 3 зон с одной и той же главной мерой (иначе весь список — «поставить фонари»)
    // и не две зоны рядом (> 900 м) — патрулю нужен список разных точек и разных действий
    const out = [], perAct = {}
    for (const i of order) {
      if (view.idx[i] < 0.6) break
      if (!out.every((z) => D.dkm(D.cells.lat[z.i], D.cells.lng[z.i], D.cells.lat[i], D.cells.lng[i]) > 0.9)) continue
      const contrib = keys.map((k, j) => ({ k, v: hr.shap[j][i] + (k === 'reports' ? view.z[i] - hr.logit[i] : 0) })).sort((a, b) => b.v - a.v)
      const main = contrib[0].k
      if ((perAct[main] || 0) >= 3) {
        // та же зона, но мера — по второму фактору, если он тоже заметно повышает риск
        if (contrib[1].v > 0.3 && (perAct[contrib[1].k] || 0) < 3) { [contrib[0], contrib[1]] = [contrib[1], contrib[0]] } else continue
      }
      perAct[contrib[0].k] = (perAct[contrib[0].k] || 0) + 1
      out.push({ i, v: view.idx[i], contrib })
      if (out.length >= 10) break
    }
    return out
  }, [D, view, hr])
  const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1)
  const zoneName = (i) => cap(D.cells.area[i] ? fmt(t.around, { a: loc(D.cells.area[i], lang) }) : fmt(t.near, { s: loc(D.places.stations[D.cells.stop_idx[i]].name, lang) }))
  let high = 0; for (let i = 0; i < D.N; i++) if (view.idx[i] >= 0.8) high++
  const openN = D.places.safe.filter((p) => isOpen(p, H)).length
  const mx = Math.max(...hourly)
  const csv = () => {
    const rows = [['#', lang === 'ru' ? 'час' : 'soat', 'lat', 'lng', lang === 'ru' ? 'индекс_риска' : 'xavf_indeksi', lang === 'ru' ? 'главный_фактор' : 'asosiy_omil', lang === 'ru' ? 'мера' : 'chora', lang === 'ru' ? 'улица' : "ko'cha"]]
    zones.forEach((z, k) => rows.push([k + 1, pad(H), D.cells.lat[z.i], D.cells.lng[z.i], Math.round(z.v * 100), ft[z.contrib[0].k].name, ft[z.contrib[0].k].action, G ? streetName(G.streetAt({ lat: D.cells.lat[z.i], lng: D.cells.lng[z.i] }), lang) : '']))
    const blob = new Blob(['\ufeff' + rows.map((r) => r.map((x) => `"${x}"`).join(',')).join('\n')], { type: 'text/csv' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `umida_patrol_${String(H).padStart(2, '0')}00.csv`; a.click()
  }
  return (
    <section>
      <h2>{t.policeTitle}</h2>
      <p className="muted">{t.policeIntro}</p>
      <div className="kpis">
        <div className="kpi"><b>{Math.round(view.avg * 100)}</b><span>{t.kAvg}</span></div>
        <div className="kpi"><b>{(high * 0.0625).toFixed(1)}</b><span>{t.kHigh}</span></div>
        <div className="kpi"><b>{openN}/{D.places.safe.length}</b><span>{t.kOpen}</span></div>
      </div>
      <h3>{zones.length >= 10 ? t.top10 : fmt(t.topN, { n: zones.length })} · {pad(H)}</h3>
      {zones.length < 10 && <p className="muted small">{t.topNote}</p>}
      {zones.map((z, k) => {
        const acts = z.contrib.filter((c, j) => j === 0 || c.v > 0.3).slice(0, 2)
        return (
          <div className="zone" key={z.i} onClick={() => focus(z.i)}>
            <div className="n" style={{ background: LEVEL_COLORS[levelOf(z.v)] }}>{k + 1}</div>
            <div>
              <div className="zt">{zoneName(z.i)}{G && (() => { const st = G.streetAt({ lat: D.cells.lat[z.i], lng: D.cells.lng[z.i] }); return st ? <span className="zs"> · {streetName(st, lang)}</span> : null })()}</div>
              <div className="zs">{t.mainFactor}: {z.contrib.slice(0, 2).map((c) => ft[c.k].name.toLowerCase()).join(', ')}</div>
              <div className="tags">{acts.map((c) => <span key={c.k} className={'tag ' + c.k}>{t.tags[c.k]}</span>)}<span className="zs">{ft[acts[0].k].action}</span></div>
            </div>
            <b>{Math.round(z.v * 100)}</b>
          </div>
        )
      })}
      {userReports.length > 0 && (
        <>
          <h3>{t.citizenTitle}</h3>
          <div className="tags">{t.cats.map((c, k) => { const n = userReports.filter((r) => (r.c ?? 4) === k).length; return n ? <span key={k} className="tag reports">{c}: {n}</span> : null })}</div>
        </>
      )}
      <h3>{t.hourly}</h3>
      <div className="chart" role="group" aria-label={t.hourly}>{hourly.map((v, h) => <button type="button" key={h} className={h === H ? 'cur' : ''} style={{ '--h': Math.max(3, (v / mx) * 100) + '%' }} title={`${pad(h)} — ${Math.round(v * 100)}`} aria-label={`${pad(h)} — ${Math.round(v * 100)}`} aria-pressed={h === H} onClick={() => setH(h)} />)}</div>
      <div className="axis"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>
      <div className="row" style={{ marginTop: 14 }}>
        <button className="btn primary" onClick={() => { if (!openReport({ D, delta, lang, ft, cats: t.cats, userReports, hourly, zoneName, streetOf: (i) => (G ? streetName(G.streetAt({ lat: D.cells.lat[i], lng: D.cells.lng[i] }), lang) : '') })) toast(t.popupBlocked) }}>📄 {t.reportPdf}</button>
        <button className="btn" onClick={csv}>{t.csv}</button>
      </div>
      <p className="priv"><Shield />{t.policePrivacy}</p>
    </section>
  )
}

const Shield = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" style={{ flex: 'none', marginTop: 1 }}><path d="M12 2l8 3v6c0 5-3.5 9.5-8 11-4.5-1.5-8-6-8-11V5z" fill="none" stroke="#1f9d63" strokeWidth="2" /></svg>
)
