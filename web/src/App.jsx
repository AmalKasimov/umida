import { useEffect, useMemo, useRef, useState } from 'react'
import MapView from './MapView.jsx'
import { T, FEATURE_TEXT, placeName, fmt } from './i18n.js'
import { loadData, hourView, hourlyMeans, reportDelta, planRoutes, pathCoords, isOpen, sigmoid, levelOf, LEVEL_COLORS } from './model.js'

const pad = (h) => String(h).padStart(2, '0') + ':00'
let UNITS = ['м', 'км'] // переключается вместе с языком
const fmtD = (m) => (m < 1000 ? Math.round(m / 10) * 10 + ' ' + UNITS[0] : (m / 1000).toFixed(1) + ' ' + UNITS[1])
const DEMOS = [
  { name: { ru: 'Ойбек → Хамид Олимжон', uz: 'Oybek → Hamid Olimjon' }, A: { lat: 41.29681, lng: 69.28021 }, B: { lat: 41.31702, lng: 69.29217 } },
  { name: { ru: 'Амир Темур → Пушкин', uz: 'Amir Temur → Pushkin' }, A: { lat: 41.30804, lng: 69.2832 }, B: { lat: 41.32151, lng: 69.29815 } },
]

function readLang() { try { return localStorage.getItem('umida-lang') || 'ru' } catch { return 'ru' } }

export default function App() {
  const [D, setD] = useState(null)
  const [lang, setLang] = useState(readLang)
  const t = T[lang], ft = FEATURE_TEXT[lang]
  UNITS = lang === 'uz' ? ['m', 'km'] : ['м', 'км']
  useEffect(() => { loadData().then(setD) }, [])
  useEffect(() => { try { localStorage.setItem('umida-lang', lang) } catch { /* нет хранилища */ } document.documentElement.lang = lang }, [lang])
  if (!D) return <div className="loading">{t.loading}</div>
  return <Main D={D} lang={lang} setLang={setLang} t={t} ft={ft} />
}

function Main({ D, lang, setLang, t, ft }) {
  const [H, setH] = useState(22)
  const [tab, setTab] = useState('map')
  const [mode, setMode] = useState('explore')
  const [selected, setSelected] = useState(-1)
  const [userReports, setUserReports] = useState([])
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

  const delta = useMemo(() => reportDelta(D, userReports), [D, userReports])
  const view = useMemo(() => hourView(D, H, delta), [D, H, delta])
  const hourly = useMemo(() => hourlyMeans(D, delta), [D, delta])
  const dark = D.meta.dark[H]
  const plan = useMemo(() => {
    if (!A || !B) return null
    const a = D.cellAt(A.lat, A.lng), b = D.cellAt(B.lat, B.lng)
    if (a < 0 || b < 0) return null
    const p = planRoutes(D, view.idx, a, b, H)
    const via = p.via >= 0 ? D.places.safe[p.via] : null
    return { ...p, coords: { safe: pathCoords(D, p.S.path, A, B, via), short: pathCoords(D, p.Q.path, A, B, null) } }
  }, [D, view, A, B, H])
  const places = useMemo(() => D.places.safe.map((p) => ({ ...p, open: isOpen(p, H), hl: !!plan?.along.has(p.id) })), [D, H, plan])

  useEffect(() => { document.querySelector('.tabbody')?.scrollTo({ top: 0 }) }, [tab])
  const toast = (m) => { setToast(m); clearTimeout(toast.t); toast.t = setTimeout(() => setToast(''), 2600) }
  useEffect(() => { if (!playing) return; const id = setInterval(() => setH((h) => (h + 1) % 24), 800); return () => clearInterval(id) }, [playing])
  useEffect(() => { setContacts(T[lang].contactsDefault) }, [lang])

  // «Проводи меня»
  const watchRef = useRef(null); watchRef.current = watch
  useEffect(() => {
    if (!watch?.running) return
    const id = setInterval(() => setWatch((w) => (w && w.running ? { ...w, left: Math.max(0, w.left - (w.fast ? 60 : 1)) } : w)), 1000)
    return () => clearInterval(id)
  }, [watch?.running])
  useEffect(() => { if (watch?.running && watch.left <= 0) { setWatch(null); sendAlert('watch') } }, [watch?.left])

  const curPos = () => {
    const w = watchRef.current
    if (w && plan) { const c = plan.coords.safe, f = 1 - w.left / w.total; const p = c[Math.min(c.length - 1, Math.floor(f * (c.length - 1)))]; return { lat: p[1], lng: p[0] } }
    if (A) return A
    return { lat: 41.3111, lng: 69.2797 }
  }
  const me = watch ? curPos() : (alerts.length ? alerts[0].pos : null)
  const contactList = contacts.split(',').map((s) => s.trim()).filter(Boolean)
  const nearestOpen = (pos) => {
    let best = null, bd = Infinity
    for (const p of D.places.safe) { if (!isOpen(p, H)) continue; const d = D.dkm(pos.lat, pos.lng, p.lat, p.lng); if (d < bd) { bd = d; best = p } }
    return { p: best, m: bd * 1000 }
  }
  function sendAlert(kind) {
    const pos = curPos(), n = nearestOpen(pos), now = new Date()
    const a = { id: Date.now(), kind, pos, near: n, time: `${String(H).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`, to: contactList }
    setAlerts((x) => [a, ...x]); setModal({ type: 'sent', alert: a }); setFlyTo({ lat: pos.lat, lng: pos.lng, zoom: 15 })
  }
  const sos = () => setModal({ type: 'count', n: 3 })
  useEffect(() => {
    if (modal?.type !== 'count') return
    const id = setTimeout(() => { if (modal.n > 1) setModal({ type: 'count', n: modal.n - 1 }); else sendAlert('sos') }, 1000)
    return () => clearTimeout(id)
  }, [modal])
  const startWatch = (minutes = wmin) => { setWatch({ total: minutes * 60, left: minutes * 60, fast, running: true }); toast(fmt(t.watchOn, { c: contactList.join(', ') })) }

  // Клики по карте
  const HINTS = { pickA: t.pickA, pickB: t.pickB, mark: t.scaryHint }
  const onMapClick = ({ lat, lng }) => {
    setPlaceCard(null)
    if (mode === 'pickA') { setA({ lat, lng }); setMode(B ? 'explore' : 'pickB'); return }
    if (mode === 'pickB') { setB({ lat, lng }); setMode('explore'); if (A) setFlyTo({ bounds: [[Math.min(A.lng, lng), Math.min(A.lat, lat)], [Math.max(A.lng, lng), Math.max(A.lat, lat)]] }); return }
    const i = D.cellAt(lat, lng)
    if (mode === 'mark') { setUserReports((r) => [...r, { lat: +lat.toFixed(4), lng: +lng.toFixed(4) }]); setMode('explore'); toast(t.scaryDone) }
    if (i >= 0) { setSelected(i); if (tab !== 'route' && tab !== 'safe') setTab('map'); document.querySelector('.tabbody')?.scrollTo({ top: 0, behavior: 'smooth' }) }
  }
  const onPlaceClick = (id) => setPlaceCard(D.places.safe[id])
  // Геолокация используется только локально, в браузере, для точки A — никуда не отправляется
  const locate = () => {
    const fallback = () => { setA({ lat: 41.3111, lng: 69.2797 }); setMode(B ? 'explore' : 'pickB'); toast(t.geoFallback) }
    if (!navigator.geolocation) return fallback()
    navigator.geolocation.getCurrentPosition((p) => {
      const pos = { lat: p.coords.latitude, lng: p.coords.longitude }
      if (D.cellAt(pos.lat, pos.lng) < 0) return fallback()
      setA(pos); setFlyTo({ ...pos, zoom: 15 }); setMode(B ? 'explore' : 'pickB')
    }, fallback, { enableHighAccuracy: true, timeout: 8000 })
  }
  const runDemo = (d) => { setA(d.A); setB(d.B); setMode('explore'); setFlyTo({ bounds: [[Math.min(d.A.lng, d.B.lng), Math.min(d.A.lat, d.B.lat)], [Math.max(d.A.lng, d.B.lng), Math.max(d.A.lat, d.B.lat)]] }) }

  const routesForMap = useMemo(() => (plan ? plan.coords : null), [plan])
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
          {['ru', 'uz'].map((l) => <button key={l} className={lang === l ? 'on' : ''} onClick={() => setLang(l)}>{l.toUpperCase()}</button>)}
        </div>
        <div className="hourbar">
          <button className="iconbtn" onClick={() => setPlaying((p) => !p)} title={t.play} aria-label={t.play}>
            <svg width="14" height="14" viewBox="0 0 24 24"><path d={playing ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M7 4l13 8-13 8z'} fill="#5b3cc4" /></svg>
          </button>
          <span className="hourlabel">{pad(H)}</span>
          <input type="range" min="0" max="23" value={H} onChange={(e) => setH(+e.target.value)} aria-label="hour" />
          <span className={'daychip' + (dark >= 0.85 ? ' night' : '')}>{daychip}</span>
        </div>
      </header>

      <aside className="panel">
        <nav className="tabs">
          {Object.entries(t.tabs).map(([k, v]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{v}</button>)}
        </nav>
        <div className="tabbody">
          {tab === 'map' && <MapTab {...{ D, t, ft, view, H, selected, mode, setMode, userReports }} />}
          {tab === 'route' && <RouteTab {...{ D, t, lang, plan, A, B, H, setMode, runDemo, locate, startWatch: (m) => { setTab('safe'); startWatch(m) } }} />}
          {tab === 'safe' && <SafeTab {...{ t, lang, contacts, setContacts, watch, setWatch, wmin, setWmin, fast, setFast, startWatch, sos, alerts, toast, contactList }} />}
          {tab === 'police' && <PoliceTab {...{ D, t, ft, view, H, hourly, setH, lang, focus: (i) => { setSelected(i); setFlyTo({ lat: D.cells.lat[i], lng: D.cells.lng[i], zoom: 14.5 }) } }} />}
        </div>
      </aside>

      <div className="mapwrap">
        <MapView D={D} view={view} night={dark >= 0.85} selected={selected} routes={routesForMap} places={places} reports={userReports}
          A={A} B={B} me={me} onMapClick={onMapClick} onPlaceClick={onPlaceClick} flyTo={flyTo} crosshair={mode !== 'explore'} />
        {HINTS[mode] && <div className="hint">{HINTS[mode]}</div>}
        {placeCard && (
          <div className="placecard">
            <button className="x" onClick={() => setPlaceCard(null)} aria-label={t.close}>×</button>
            <b>{placeName(placeCard, lang)}</b>
            <div>{placeCard.h24 ? t.open24 : t.open8} · <b style={{ color: isOpen(placeCard, H) ? '#1f9d63' : '#d7263d' }}>{isOpen(placeCard, H) ? t.openNow : t.closedNow}</b></div>
            <small>{t.placeDesc}</small>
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

      {modal && <Modal {...{ modal, setModal, t, lang, contactList, toast, D, H, onToSafe: (a) => { setA(a.pos); setB({ lat: a.near.p.lat, lng: a.near.p.lng }); setModal(null); setTab('route') } }} />}
      <div className={'toast' + (toastMsg ? ' on' : '')}>{toastMsg}</div>
    </div>
  )
}

/* ------------------------------------------------------------------ Карта */
function MapTab({ D, t, ft, view, H, selected, mode, setMode, userReports }) {
  const m = D.meta
  return (
    <section>
      <h2>{t.mapTitle}</h2>
      <p className="muted">{t.mapIntro}</p>
      {selected < 0 ? <div className="card soft"><b>{t.pickCell}</b><p className="muted" style={{ margin: '4px 0 0' }}>{t.pickCellHint}</p></div>
        : <Explain {...{ D, t, ft, view, H, i: selected }} />}
      <div className="row">
        <button className={'btn' + (mode === 'mark' ? ' on' : '')} onClick={() => setMode(mode === 'mark' ? 'explore' : 'mark')}>
          <svg width="14" height="14" viewBox="0 0 24 24"><path d="M12 2a7 7 0 00-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 00-7-7z" fill="none" stroke="currentColor" strokeWidth="2" /></svg>{t.scary}
        </button>
        {userReports.length > 0 && <span className="muted">+{userReports.length}</span>}
      </div>
      <p className="priv"><Shield />{t.privacy}</p>
      <details>
        <summary>{t.howTitle}</summary>
        <p>{fmt(t.how1, { rows: m.n_rows.toLocaleString('ru-RU'), trees: m.n_trees, auc: m.auc })}</p>
        <p>{t.how2}</p>
        <p>{t.how3}</p>
      </details>
    </section>
  )
}

function Explain({ D, t, ft, view, H, i }) {
  const hr = D.risk[H], keys = D.meta.features.map((f) => f.key)
  const delta = view.z[i] - hr.logit[i]
  const contrib = keys.map((k, j) => ({ k, v: hr.shap[j][i] + (k === 'reports' ? delta : 0) }))
  const mx = Math.max(0.8, ...contrib.map((c) => Math.abs(c.v)))
  const v = view.idx[i], lv = levelOf(v), dark = D.meta.dark[H]
  const sp = D.places.safe[hr.safe_id[i]]
  const raw = {
    light: dark === 0 ? t.lightDay : `${Math.round(hr.light[i] * 100)}% ${t.lit}`,
    people: `≈ ${hr.people[i]} ${t.ppl}`,
    stop_m: `${D.places.stations[D.cells.stop_idx[i]].name} — ${fmtD(D.cells.stop_m[i])}`,
    reports: `${t.reportsNear}: ${D.cells.reports[i].toFixed(1)}`,
    safe_m: sp ? `${sp.name} — ${fmtD(hr.safe_m[i])}` : t.none,
  }
  const top = contrib.slice().sort((a, b) => b.v - a.v)[0]
  return (
    <div className="card soft">
      <div className="row between"><b>{t.cell} #{i} · {pad(H)}</b><span className="pill" style={{ background: LEVEL_COLORS[lv] }}>{t.levels[lv]}</span></div>
      <div className="riskbig"><b>{Math.round(v * 100)}</b><span className="muted">/100 {t.riskIndex}<br />{t.cityAvg}: {Math.round(view.avg * 100)} · {t.prob}: {(sigmoid(view.z[i]) * 100).toFixed(2)}%</span></div>
      <h3>{t.contrib}</h3>
      {contrib.map((c) => {
        const w = (Math.abs(c.v) / mx) * 50, pos = c.v > 0
        return (
          <div className="fbar" key={c.k}>
            <div className="nm">{ft[c.k].name}<small>{raw[c.k]}</small></div>
            <div className="track"><div className="fill" style={pos ? { left: '50%', width: w + '%', background: '#e0503a' } : { right: '50%', width: w + '%', background: '#1f9d63' }} /></div>
            <div className="v" style={{ color: pos ? '#c0392b' : '#1f9d63' }}>{pos ? '+' : '−'}{Math.abs(c.v).toFixed(2)}</div>
          </div>
        )
      })}
      <p className="muted small">{t.contribNote}</p>
      {top.v > 0.15 && <div className="card" style={{ marginBottom: 0 }}><b>{t.recommended}</b> {ft[top.k].action}</div>}
    </div>
  )
}

/* --------------------------------------------------------------- Маршрут */
function RouteTab({ D, t, lang, plan, A, B, H, setMode, runDemo, startWatch, locate }) {
  const f = (p) => (p ? `${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}` : t.notSet)
  const mins = (km) => Math.round((km / 4.8) * 60)
  let res = null
  if (plan) {
    const { S, Q } = plan, dm = mins(S.len) - mins(Q.len), red = Q.avg > 0 ? Math.round((1 - S.avg / Q.avg) * 100) : 0
    const via = plan.via >= 0 ? D.places.safe[plan.via] : null
    res = (
      <>
        <div className="card soft">
          <div className="muted small b">{fmt(t.asOf, { h: pad(H) })}</div>
          <div className="delta">{dm > 0 ? '+' + dm : dm} {t.min}, {lang === 'ru' ? 'риск' : 'xavf'} {red > 0 ? '−' + red : '±' + Math.abs(red)}%</div>
          <div className="muted">{t.vsShort}</div>
        </div>
        <div className="cmp">
          <div className="c safe"><span className="lbl"><span className="sw" style={{ background: '#5b3cc4' }} />{t.safeRoute}</span><b>{mins(S.len)} {t.min}</b>
            <span className="muted">{S.len.toFixed(1)} {t.km} · {t.avgRisk} {Math.round(S.avg * 100)}<br />{t.maxRisk} {Math.round(S.max * 100)}</span></div>
          <div className="c"><span className="lbl"><span className="sw dash" />{t.shortRoute}</span><b>{mins(Q.len)} {t.min}</b>
            <span className="muted">{Q.len.toFixed(1)} {t.km} · {t.avgRisk} {Math.round(Q.avg * 100)}<br />{t.maxRisk} {Math.round(Q.max * 100)}</span></div>
        </div>
        {via && <p><b>{t.via}</b> {placeName(via, lang)} ({via.h24 ? t.open24 : t.open8})</p>}
        <p className="muted">{fmt(t.alongRoute, { n: plan.along.size })}</p>
        <button className="btn primary block" onClick={() => startWatch(Math.ceil((mins(S.len) + 5) / 5) * 5)}>{t.startWatch}</button>
      </>
    )
  }
  return (
    <section>
      <h2>{t.routeTitle}</h2>
      <p className="muted">{t.routeIntro}</p>
      <div className="card">
        <div className="row between"><span><b style={{ color: '#0b7a4f' }}>A</b> {t.from}: <span className="muted">{f(A)}</span></span><span className="row"><button className="btn" onClick={locate} title={t.here}>📍</button><button className="btn" onClick={() => setMode('pickA')}>{t.onMap}</button></span></div>
        <div className="row between" style={{ marginTop: 8 }}><span><b style={{ color: '#d7263d' }}>B</b> {t.to}: <span className="muted">{f(B)}</span></span><button className="btn" onClick={() => setMode('pickB')}>{t.onMap}</button></div>
      </div>
      <div className="row">{DEMOS.map((d, k) => <button key={k} className="btn" onClick={() => runDemo(d)}>{t.demoRoute}: {d.name[lang]}</button>)}</div>
      {res}
    </section>
  )
}

/* ------------------------------------------------------- SOS и «Проводи меня» */
function SafeTab({ t, lang, contacts, setContacts, watch, setWatch, wmin, setWmin, fast, setFast, startWatch, sos, alerts, toast, contactList }) {
  const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.round(s % 60)).padStart(2, '0')}`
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
      {alerts.map((a) => <div className="card" key={a.id}><b>{a.kind === 'sos' ? 'SOS' : t.watch} · {a.time}</b><Messages a={a} t={t} lang={lang} /></div>)}
    </section>
  )
}

function Messages({ a, t, lang }) {
  const ll = `${a.pos.lat.toFixed(5)}, ${a.pos.lng.toFixed(5)}`
  const url = `https://www.openstreetmap.org/?mlat=${a.pos.lat.toFixed(5)}&mlon=${a.pos.lng.toFixed(5)}#map=17/${a.pos.lat.toFixed(5)}/${a.pos.lng.toFixed(5)}`
  return a.to.map((c) => (
    <div className="msg" key={c}>
      <div className="from">{fmt(t.tgFor, { c })}</div>
      {a.kind === 'sos' ? t.msgSos : t.msgWatch}<br />
      {t.msgLoc}: <a href={url} target="_blank" rel="noopener noreferrer">{ll}</a><br />
      {t.msgTime}: {a.time}<br />
      {t.msgSafe}: {a.near.p ? `${placeName(a.near.p, lang)} — ${fmtD(a.near.m)}` : t.none}<br />
      {t.msgCall}
    </div>
  ))
}

function Modal({ modal, setModal, t, lang, contactList, toast, onToSafe }) {
  return (
    <div className="modal" onClick={(e) => { if (e.target === e.currentTarget && modal.type !== 'count') setModal(null) }}>
      <div className="box">
        {modal.type === 'count' ? (
          <>
            <h2 className="center">{t.sosSending}</h2>
            <div className="count">{modal.n}</div>
            <p className="muted center">{fmt(t.sosTo, { c: contactList.join(', ') || '—' })}</p>
            <button className="btn block" onClick={() => { setModal(null); toast(t.sosCancelled) }}>{t.cancel}</button>
          </>
        ) : (
          <>
            <h2>{modal.alert.kind === 'sos' ? t.sosSent : t.autoSent}</h2>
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
function PoliceTab({ D, t, ft, view, H, hourly, setH, lang, focus }) {
  const hr = D.risk[H], keys = D.meta.features.map((f) => f.key)
  const zones = useMemo(() => {
    const order = Array.from({ length: D.N }, (_, i) => i).sort((a, b) => view.z[b] - view.z[a])
    const out = []
    for (const i of order) {
      if (out.every((z) => D.dkm(D.cells.lat[z.i], D.cells.lng[z.i], D.cells.lat[i], D.cells.lng[i]) > 0.9)) {
        const contrib = keys.map((k, j) => ({ k, v: hr.shap[j][i] + (k === 'reports' ? view.z[i] - hr.logit[i] : 0) })).sort((a, b) => b.v - a.v)
        out.push({ i, v: view.idx[i], contrib })
      }
      if (out.length >= 10) break
    }
    return out
  }, [D, view, hr])
  const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1)
  const zoneName = (i) => cap(D.cells.area[i] ? fmt(t.around, { a: D.cells.area[i] }) : fmt(t.near, { s: D.places.stations[D.cells.stop_idx[i]].name }))
  let high = 0; for (let i = 0; i < D.N; i++) if (view.idx[i] >= 0.8) high++
  const openN = D.places.safe.filter((p) => isOpen(p, H)).length
  const mx = Math.max(...hourly)
  const csv = () => {
    const rows = [['#', lang === 'ru' ? 'час' : 'soat', 'lat', 'lng', lang === 'ru' ? 'индекс_риска' : 'xavf_indeksi', lang === 'ru' ? 'главный_фактор' : 'asosiy_omil', lang === 'ru' ? 'мера' : 'chora']]
    zones.forEach((z, k) => rows.push([k + 1, pad(H), D.cells.lat[z.i], D.cells.lng[z.i], Math.round(z.v * 100), ft[z.contrib[0].k].name, ft[z.contrib[0].k].action]))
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
      <h3>{t.top10} · {pad(H)}</h3>
      {zones.map((z, k) => {
        const acts = z.contrib.filter((c, j) => j === 0 || c.v > 0.3).slice(0, 2)
        return (
          <div className="zone" key={z.i} onClick={() => focus(z.i)}>
            <div className="n" style={{ background: LEVEL_COLORS[levelOf(z.v)] }}>{k + 1}</div>
            <div>
              <div className="zt">{zoneName(z.i)}</div>
              <div className="zs">{t.mainFactor}: {z.contrib.slice(0, 2).map((c) => ft[c.k].name.toLowerCase()).join(', ')}</div>
              <div className="tags">{acts.map((c) => <span key={c.k} className={'tag ' + c.k}>{t.tags[c.k]}</span>)}<span className="zs">{ft[acts[0].k].action}</span></div>
            </div>
            <b>{Math.round(z.v * 100)}</b>
          </div>
        )
      })}
      <h3>{t.hourly}</h3>
      <div className="chart">{hourly.map((v, h) => <div key={h} className={h === H ? 'cur' : ''} style={{ height: Math.max(3, (v / mx) * 100) + '%' }} title={`${pad(h)} — ${Math.round(v * 100)}`} onClick={() => setH(h)} />)}</div>
      <div className="axis"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>
      <div className="row" style={{ marginTop: 14 }}><button className="btn" onClick={csv}>{t.csv}</button></div>
      <p className="priv"><Shield />{t.policePrivacy}</p>
    </section>
  )
}

const Shield = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" style={{ flex: 'none', marginTop: 1 }}><path d="M12 2l8 3v6c0 5-3.5 9.5-8 11-4.5-1.5-8-6-8-11V5z" fill="none" stroke="#1f9d63" strokeWidth="2" /></svg>
)
