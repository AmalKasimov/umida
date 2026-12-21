// Функции личной безопасности: «Держи кнопку», фейковый звонок, скрытый SOS, аудиозапись.
// Всё работает на устройстве; наружу уходит только сигнал SOS близким (в MVP — демо-сообщение).
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

export const SX = {
  ru: {
    holdTitle: 'Держи кнопку',
    holdIntro: 'Идёте одна — держите палец на кнопке. Отпустили и не ввели PIN за 10 секунд — SOS уйдёт сам.',
    holdIdle: 'Нажмите и держите', holdOn: 'Держите… отпустите, если опасно',
    holdPin: 'Введите PIN, чтобы отменить', pinLabel: 'Задайте свой PIN (4 цифры)', pinWrong: 'Неверный PIN',
    pinFirst: 'Сначала задайте PIN ниже', pinSave: 'Сохранить PIN', pinSaved: 'PIN сохранён', pinNeed4: 'PIN — ровно 4 цифры', pinChange: 'Сменить PIN', pinNew: 'Новый PIN (4 цифры)',
    holdSafe: 'Отменено — вы в безопасности', holdLeft: 'SOS через {n} с',
    fakeTitle: 'Фейковый звонок', fakeIntro: 'Входящий «звонок» поможет уйти от неприятного разговора.',
    fakeIn: 'Позвонить через', sec: 'с', fakeStart: 'Запланировать звонок', fakeSoon: 'Звонок через {n} с',
    caller: 'Мама', incoming: 'Входящий вызов…', accept: 'Ответить', decline: 'Отклонить', mobile: 'мобильный',
    hiddenTitle: 'Скрытый SOS',
    hiddenIntro: 'Без экрана и без отсчёта: SOS уходит сразу и тихо.',
    hiddenKey: 'На компьютере: Alt+Shift+S. На телефоне — три раза «громкость вниз», если браузер передаёт эту кнопку (большинство не передаёт; полноценно — в нативном приложении).',
    hiddenVoice: 'Голосом: «Umida, yordam» или «Умида, помоги»', voiceCloud: 'Распознавание речи выполняет браузер: в Chrome звук с микрофона, пока режим включён, обрабатывают серверы Google. Включайте только когда нужно.',
    voiceNo: 'Этот браузер не поддерживает распознавание речи',
    voiceOn: 'Слушаю кодовую фразу', recTitle: 'Записывать звук 30 с после SOS',
    recIntro: 'Запись никуда не отправляется и доступна, пока открыта страница, — скачайте её, чтобы сохранить. В пилоте — зашифрованная копия на сервер.',
    recOn: 'Идёт запись звука…', recDone: 'Аудиозапись (30 с)', recSave: 'Скачать запись', recNo: 'Нет доступа к микрофону — запись не сделана',
    hiddenSent: 'Тихий SOS (демо) — сигнал записан во вкладке «Защита»', holdSent: 'кнопку отпустили, PIN не введён',
  },
  uz: {
    holdTitle: 'Tugmani ushlab turing',
    holdIntro: "Yolg'iz ketyapsizmi — barmog'ingizni tugmada ushlang. Qo'yib yubordingiz va 10 soniyada PIN kiritmadingiz — SOS o'zi ketadi.",
    holdIdle: 'Bosib ushlab turing', holdOn: "Ushlab turing… xavf bo'lsa qo'yib yuboring",
    holdPin: 'Bekor qilish uchun PIN kiriting', pinLabel: "O'z PIN kodingizni o'rnating (4 raqam)", pinWrong: "PIN noto'g'ri",
    pinFirst: "Avval quyida PIN o'rnating", pinSave: 'PINni saqlash', pinSaved: 'PIN saqlandi', pinNeed4: 'PIN — aynan 4 raqam', pinChange: "PINni o'zgartirish", pinNew: 'Yangi PIN (4 raqam)',
    holdSafe: 'Bekor qilindi — siz xavfsizsiz', holdLeft: 'SOS {n} soniyadan keyin',
    fakeTitle: "Soxta qo'ng'iroq", fakeIntro: "Kiruvchi «qo'ng'iroq» noxush suhbatdan chiqib ketishga yordam beradi.",
    fakeIn: "Qo'ng'iroq", sec: 's', fakeStart: "Qo'ng'iroqni rejalashtirish", fakeSoon: "Qo'ng'iroq {n} soniyadan keyin",
    caller: 'Onam', incoming: "Kiruvchi qo'ng'iroq…", accept: 'Javob berish', decline: 'Rad etish', mobile: 'mobil',
    hiddenTitle: 'Yashirin SOS',
    hiddenIntro: 'Ekransiz va sanoqsiz: SOS darhol va jimgina ketadi.',
    hiddenKey: "Kompyuterda: Alt+Shift+S. Telefonda — «ovozni pasaytirish»ni 3 marta, agar brauzer bu tugmani uzatsa (ko'pchiligi uzatmaydi; to'liq — native ilovada).",
    hiddenVoice: "Ovoz bilan: «Umida, yordam»", voiceCloud: "Nutqni brauzer taniydi: Chromeda rejim yoqilgan vaqtda mikrofon ovozi Google serverlarida qayta ishlanadi. Faqat kerak bo'lganda yoqing.",
    voiceNo: "Bu brauzer nutqni tanimaydi",
    voiceOn: 'Kod iborani tinglayapman', recTitle: "SOSdan keyin 30 s ovoz yozish",
    recIntro: "Yozuv hech qayerga yuborilmaydi va sahifa ochiq turguncha saqlanadi — uni yuklab oling. Pilotda — shifrlangan nusxa serverga.",
    recOn: 'Ovoz yozilmoqda…', recDone: 'Audio yozuv (30 s)', recSave: 'Yozuvni yuklab olish', recNo: "Mikrofonga ruxsat yo'q — yozilmadi",
    hiddenSent: "Yashirin SOS (demo) — signal «Himoya» bo'limida", holdSent: "tugma qo'yib yuborildi, PIN kiritilmadi",
  },
}
const f = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k])

/* ----------------------------------------------------------- Держи кнопку */
// PIN хранится только как SHA-256-хеш, по умолчанию его нет — пользовательница задаёт свой
const PIN_KEY = 'umida-pinh'
async function pinHash(pin) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('umida-pin:' + pin))
  return Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('')
}
export function HoldButton({ x, onSos, toast }) {
  const [st, setSt] = useState('idle') // idle | hold | pin
  const [left, setLeft] = useState(10)
  const [hash, setHash] = useState(() => { try { localStorage.removeItem('umida-pin'); return localStorage.getItem(PIN_KEY) || '' } catch { return '' } })
  const [setting, setSetting] = useState(false)
  const [newPin, setNewPin] = useState('')
  const [typed, setTyped] = useState('')
  const inp = useRef(null)
  useEffect(() => {
    if (st !== 'pin') return
    if (left <= 0) { setSt('idle'); onSos('hold'); return }
    const id = setTimeout(() => setLeft((n) => n - 1), 1000)
    return () => clearTimeout(id)
  }, [st, left])
  useEffect(() => { if (st === 'pin') inp.current?.focus() }, [st])
  const down = (e) => { e.preventDefault(); if (hash && st !== 'pin') setSt('hold') }
  const up = () => { if (st === 'hold') { setLeft(10); setTyped(''); setSt('pin'); navigator.vibrate?.(200) } }
  const check = async (v) => {
    setTyped(v)
    if (v.length < 4) return
    if ((await pinHash(v)) === hash) { setSt('idle'); toast(x.holdSafe) } else { toast(x.pinWrong); setTyped('') }
  }
  const savePin = async () => {
    if (!/^\d{4}$/.test(newPin)) return toast(x.pinNeed4)
    const h = await pinHash(newPin)
    try { localStorage.setItem(PIN_KEY, h) } catch { /* */ }
    setHash(h); setNewPin(''); setSetting(false); toast(x.pinSaved)
  }
  return (
    <div className="card">
      <b>{x.holdTitle}</b>
      <p className="muted" style={{ marginTop: 4 }}>{x.holdIntro}</p>
      {st !== 'pin' ? (
        <>
          <button className={'holdbtn' + (st === 'hold' ? ' on' : '')} aria-pressed={st === 'hold'} disabled={!hash}
            onPointerDown={down} onPointerUp={up} onPointerLeave={up} onPointerCancel={up}
            onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') down(e) }} onKeyUp={(e) => { if (e.key === ' ' || e.key === 'Enter') up() }}
            onContextMenu={(e) => e.preventDefault()}>
            {!hash ? x.pinFirst : st === 'hold' ? x.holdOn : x.holdIdle}
          </button>
          {!hash || setting ? (
            <div className="row" style={{ alignItems: 'flex-end' }}>
              <div>
                <label className="f" htmlFor="pin">{hash ? x.pinNew : x.pinLabel}</label>
                <input className="t" id="pin" type="password" inputMode="numeric" autoComplete="new-password" maxLength={4} value={newPin} onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))} style={{ maxWidth: 120 }} />
              </div>
              <button className="btn primary" onClick={savePin}>{x.pinSave}</button>
            </div>
          ) : <button className="linkbtn small" onClick={() => setSetting(true)}>{x.pinChange}</button>}
        </>
      ) : (
        <div className="pinbox" role="alertdialog" aria-live="assertive" aria-label={x.holdPin}>
          <div className="count">{left}</div>
          <p className="center"><b>{f(x.holdLeft, { n: left })}</b></p>
          <label className="f" htmlFor="pincheck">{x.holdPin}</label>
          <input ref={inp} className="t pincode" id="pincheck" inputMode="numeric" type="password" maxLength={4} value={typed} onChange={(e) => check(e.target.value.replace(/\D/g, ''))} autoComplete="off" />
        </div>
      )}
    </div>
  )
}

/* -------------------------------------------------------- Фейковый звонок */
export function FakeCall({ x, toast }) {
  const [delay, setDelay] = useState(10)
  const [state, setState] = useState(null) // null | {wait} | 'ring' | {talk}
  const audio = useRef(null), actx = useRef(null)
  useEffect(() => {
    if (state?.wait === undefined) return
    if (state.wait <= 0) { setState('ring'); return }
    const id = setTimeout(() => setState({ wait: state.wait - 1 }), 1000)
    return () => clearTimeout(id)
  }, [state])
  useEffect(() => {
    if (state !== 'ring') return
    const stop = ring(actx.current); navigator.vibrate?.([600, 400, 600, 400, 600, 400, 600])
    audio.current = stop
    return () => { stop(); navigator.vibrate?.(0) }
  }, [state])
  useEffect(() => {
    if (state?.talk === undefined) return
    const id = setTimeout(() => setState({ talk: state.talk + 1 }), 1000)
    return () => clearTimeout(id)
  }, [state])
  const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
  return (
    <div className="card">
      <b>{x.fakeTitle}</b>
      <p className="muted" style={{ marginTop: 4 }}>{x.fakeIntro}</p>
      <div className="row" style={{ alignItems: 'center' }}>
        <label className="small" htmlFor="fakein">{x.fakeIn}</label>
        <select className="t" id="fakein" value={delay} onChange={(e) => setDelay(+e.target.value)} style={{ width: 'auto' }}>
          {[5, 10, 30, 60].map((s) => <option key={s} value={s}>{s} {x.sec}</option>)}
        </select>
        <button className="btn primary grow" onClick={() => {
          // AudioContext создаётся по нажатию — иначе телефон заглушит рингтон (политика автозвука)
          try { if (!actx.current) actx.current = new (window.AudioContext || window.webkitAudioContext)(); actx.current.resume?.() } catch { /* */ }
          setState({ wait: delay }); toast(f(x.fakeSoon, { n: delay }))
        }}>{state?.wait ? f(x.fakeSoon, { n: state.wait }) : x.fakeStart}</button>
      </div>
      {(state === 'ring' || state?.talk !== undefined) && createPortal(
        <div className="fakecall" role="dialog" aria-modal="true" aria-label={x.incoming}>
          <div className="avatar">{x.caller[0]}</div>
          <div className="who">{x.caller}</div>
          <div className="sub">{state === 'ring' ? `${x.incoming} · ${x.mobile}` : mmss(state.talk)}</div>
          <div className="callbtns">
            <button className="cbtn no" autoFocus onClick={() => setState(null)} aria-label={x.decline}>✕<span>{x.decline}</span></button>
            {state === 'ring' && <button className="cbtn yes" onClick={() => setState({ talk: 0 })} aria-label={x.accept}>✆<span>{x.accept}</span></button>}
          </div>
        </div>, document.body
      )}
    </div>
  )
}

// Рингтон через WebAudio — без файлов
function ring(shared) {
  let ctx, timer, alive = true
  try {
    ctx = shared || new (window.AudioContext || window.webkitAudioContext)()
    ctx.resume?.()
    const beep = () => {
      if (!alive) return
      for (const [t0, fr] of [[0, 880], [0.25, 660], [0.5, 880], [0.75, 660]]) {
        const o = ctx.createOscillator(), g = ctx.createGain()
        o.frequency.value = fr; o.type = 'sine'
        g.gain.setValueAtTime(0.0001, ctx.currentTime + t0)
        g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + t0 + 0.02)
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t0 + 0.22)
        o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + t0); o.stop(ctx.currentTime + t0 + 0.24)
      }
      timer = setTimeout(beep, 2000)
    }
    beep()
  } catch { /* звук недоступен */ }
  return () => { alive = false; clearTimeout(timer); try { if (!shared) ctx?.close() } catch { /* */ } }
}

/* -------------------------------------------------------------- Скрытый SOS */
const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)
const PHRASE = /(umida|умида|умид)[\s,.!?—-]*(yordam|ёрдам|йордам|помоги|помогите|help)/i

export function useHiddenSos(onSos, voiceOn, lang) {
  const presses = useRef([])
  useEffect(() => {
    const onKey = (e) => {
      if (e.repeat) return
      // компьютер: сочетание Alt+Shift+S; телефон: кнопка громкости, если браузер её передаёт
      if (e.altKey && e.shiftKey && e.code === 'KeyS') { e.preventDefault(); onSos('hidden'); return }
      if (!['AudioVolumeDown', 'VolumeDown'].includes(e.key)) return
      const now = Date.now()
      presses.current = [...presses.current.filter((t) => now - t < 1500), now]
      if (presses.current.length >= 3) { presses.current = []; onSos('hidden') }
    }
    addEventListener('keydown', onKey); return () => removeEventListener('keydown', onKey)
  }, [onSos])
  useEffect(() => {
    if (!voiceOn || !SR) return
    let rec, stopped = false, matched = false
    const start = () => {
      rec = new SR(); rec.lang = lang === 'uz' ? 'uz-UZ' : 'ru-RU'; rec.continuous = true; rec.interimResults = true
      rec.onresult = (ev) => {
        if (matched || stopped) return // после stop() браузер присылает ещё один, итоговый результат
        const txt = Array.from(ev.results).slice(ev.resultIndex).map((r) => r[0].transcript).join(' ')
        if (PHRASE.test(txt)) { matched = true; rec.stop(); onSos('hidden') }
      }
      rec.onerror = (e) => { if (['not-allowed', 'service-not-allowed', 'audio-capture'].includes(e.error)) stopped = true }
      rec.onend = () => { if (!stopped) setTimeout(() => { if (stopped) return; matched = false; try { start() } catch { /* */ } }, matched ? 3000 : 300) }
      try { rec.start() } catch { /* */ }
    }
    start()
    return () => { stopped = true; try { rec?.stop() } catch { /* */ } }
  }, [voiceOn, lang, onSos])
}
export const voiceSupported = !!SR

export function HiddenSos({ x, voice, setVoice, rec, setRec }) {
  return (
    <div className="card">
      <b>{x.hiddenTitle}</b>
      <p className="muted" style={{ marginTop: 4 }}>{x.hiddenIntro}</p>
      <p className="small">⌨ {x.hiddenKey}</p>
      <label className="row small" style={{ margin: '8px 0' }}>
        <input type="checkbox" checked={voice} disabled={!SR} onChange={(e) => setVoice(e.target.checked)} /> 🎙 {SR ? x.hiddenVoice : x.voiceNo}
      </label>
      {SR && <p className="small muted" style={{ margin: '0 0 6px' }}>{x.voiceCloud}</p>}
      {voice && SR && <p className="small muted">● {x.voiceOn}</p>}
      <label className="row small" style={{ margin: '8px 0 0' }}>
        <input type="checkbox" checked={rec} onChange={(e) => setRec(e.target.checked)} /> ⏺ {x.recTitle}
      </label>
      <p className="small muted" style={{ marginTop: 4 }}>{x.recIntro}</p>
    </div>
  )
}

/* ----------------------------------------------- Аудиозапись после SOS (30 с) */
let recording = false
export async function recordAudio(seconds = 30) {
  if (recording) throw new Error('busy') // одна запись за раз
  recording = true
  let stream
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const mr = new MediaRecorder(stream), chunks = []
    mr.ondataavailable = (e) => e.data.size && chunks.push(e.data)
    return await new Promise((resolve, reject) => {
      mr.onstop = () => { stream.getTracks().forEach((t) => t.stop()); recording = false; resolve(URL.createObjectURL(new Blob(chunks, { type: mr.mimeType || 'audio/webm' }))) }
      mr.onerror = (e) => { stream.getTracks().forEach((t) => t.stop()); recording = false; reject(e.error || e) }
      mr.start(); setTimeout(() => mr.state !== 'inactive' && mr.stop(), seconds * 1000)
    })
  } catch (e) {
    stream?.getTracks().forEach((t) => t.stop()) // микрофон не остаётся включённым при ошибке
    recording = false
    throw e
  }
}
