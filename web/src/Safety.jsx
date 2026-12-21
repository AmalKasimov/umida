// Функции личной безопасности: «Держи кнопку», фейковый звонок, скрытый SOS, аудиозапись.
// Всё работает на устройстве; наружу уходит только сигнал SOS близким (в MVP — демо-сообщение).
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

export const SX = {
  ru: {
    holdTitle: 'Держи кнопку',
    holdIntro: 'Идёте одна — держите палец на кнопке. Отпустили и не ввели PIN за 10 секунд — SOS уйдёт сам.',
    holdIdle: 'Нажмите и держите', holdOn: 'Держите… отпустите, если опасно',
    holdPin: 'Введите PIN, чтобы отменить', pinLabel: 'Ваш PIN (4 цифры)', pinWrong: 'Неверный PIN',
    holdSafe: 'Отменено — вы в безопасности', holdLeft: 'SOS через {n} с',
    fakeTitle: 'Фейковый звонок', fakeIntro: 'Входящий «звонок» поможет уйти от неприятного разговора.',
    fakeIn: 'Позвонить через', sec: 'с', fakeStart: 'Запланировать звонок', fakeSoon: 'Звонок через {n} с',
    caller: 'Мама', incoming: 'Входящий вызов…', accept: 'Ответить', decline: 'Отклонить', mobile: 'мобильный',
    hiddenTitle: 'Скрытый SOS',
    hiddenIntro: 'Без экрана и без отсчёта: SOS уходит сразу и тихо.',
    hiddenKey: 'Три раза быстро нажать «громкость вниз» (на ноутбуке — клавиша ↓)',
    hiddenVoice: 'Голосом: «Umida, yordam» или «Умида, помоги»',
    voiceNo: 'Этот браузер не поддерживает распознавание речи',
    voiceOn: 'Слушаю кодовую фразу', recTitle: 'Записывать звук 30 с после SOS',
    recIntro: 'Запись остаётся на телефоне как доказательство. В пилоте — зашифрованная копия на сервер.',
    recOn: 'Идёт запись звука…', recDone: 'Аудиозапись (30 с)', recNo: 'Нет доступа к микрофону — запись не сделана',
    hiddenSent: 'Тихий SOS отправлен', holdSent: 'кнопку отпустили, PIN не введён',
  },
  uz: {
    holdTitle: 'Tugmani ushlab turing',
    holdIntro: "Yolg'iz ketyapsizmi — barmog'ingizni tugmada ushlang. Qo'yib yubordingiz va 10 soniyada PIN kiritmadingiz — SOS o'zi ketadi.",
    holdIdle: 'Bosib ushlab turing', holdOn: "Ushlab turing… xavf bo'lsa qo'yib yuboring",
    holdPin: 'Bekor qilish uchun PIN kiriting', pinLabel: 'PIN (4 raqam)', pinWrong: "PIN noto'g'ri",
    holdSafe: 'Bekor qilindi — siz xavfsizsiz', holdLeft: 'SOS {n} soniyadan keyin',
    fakeTitle: "Soxta qo'ng'iroq", fakeIntro: "Kiruvchi «qo'ng'iroq» noxush suhbatdan chiqib ketishga yordam beradi.",
    fakeIn: "Qo'ng'iroq", sec: 's', fakeStart: "Qo'ng'iroqni rejalashtirish", fakeSoon: "Qo'ng'iroq {n} soniyadan keyin",
    caller: 'Onam', incoming: "Kiruvchi qo'ng'iroq…", accept: 'Javob berish', decline: 'Rad etish', mobile: 'mobil',
    hiddenTitle: 'Yashirin SOS',
    hiddenIntro: 'Ekransiz va sanoqsiz: SOS darhol va jimgina ketadi.',
    hiddenKey: "«Ovozni pasaytirish»ni 3 marta tez bosing (noutbukda — ↓ tugmasi)",
    hiddenVoice: "Ovoz bilan: «Umida, yordam»",
    voiceNo: "Bu brauzer nutqni tanimaydi",
    voiceOn: 'Kod iborani tinglayapman', recTitle: "SOSdan keyin 30 s ovoz yozish",
    recIntro: "Yozuv telefonda dalil sifatida qoladi. Pilotda — shifrlangan nusxa serverga.",
    recOn: 'Ovoz yozilmoqda…', recDone: 'Audio yozuv (30 s)', recNo: "Mikrofonga ruxsat yo'q — yozilmadi",
    hiddenSent: 'Yashirin SOS yuborildi', holdSent: "tugma qo'yib yuborildi, PIN kiritilmadi",
  },
}
const f = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k])

/* ----------------------------------------------------------- Держи кнопку */
export function HoldButton({ x, onSos, toast }) {
  const [st, setSt] = useState('idle') // idle | hold | pin
  const [left, setLeft] = useState(10)
  const [pin, setPin] = useState(() => { try { return localStorage.getItem('umida-pin') || '1234' } catch { return '1234' } })
  const [typed, setTyped] = useState('')
  const inp = useRef(null)
  useEffect(() => { try { localStorage.setItem('umida-pin', pin) } catch { /* */ } }, [pin])
  useEffect(() => {
    if (st !== 'pin') return
    if (left <= 0) { setSt('idle'); onSos('hold'); return }
    const id = setTimeout(() => setLeft((n) => n - 1), 1000)
    return () => clearTimeout(id)
  }, [st, left])
  useEffect(() => { if (st === 'pin') inp.current?.focus() }, [st])
  const down = (e) => { e.preventDefault(); if (st !== 'pin') setSt('hold') }
  const up = () => { if (st === 'hold') { setLeft(10); setTyped(''); setSt('pin'); navigator.vibrate?.(200) } }
  const check = (v) => {
    setTyped(v)
    if (v.length < pin.length) return
    if (v === pin) { setSt('idle'); toast(x.holdSafe) } else { toast(x.pinWrong); setTyped('') }
  }
  return (
    <div className="card">
      <b>{x.holdTitle}</b>
      <p className="muted" style={{ marginTop: 4 }}>{x.holdIntro}</p>
      {st !== 'pin' ? (
        <>
          <button className={'holdbtn' + (st === 'hold' ? ' on' : '')} aria-pressed={st === 'hold'}
            onPointerDown={down} onPointerUp={up} onPointerLeave={up} onPointerCancel={up}
            onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') down(e) }} onKeyUp={(e) => { if (e.key === ' ' || e.key === 'Enter') up() }}
            onContextMenu={(e) => e.preventDefault()}>
            {st === 'hold' ? x.holdOn : x.holdIdle}
          </button>
          <label className="f" htmlFor="pin">{x.pinLabel}</label>
          <input className="t" id="pin" inputMode="numeric" maxLength={4} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4) || '')} style={{ maxWidth: 120 }} />
        </>
      ) : (
        <div className="pinbox" role="alertdialog" aria-live="assertive">
          <div className="count">{left}</div>
          <p className="center"><b>{f(x.holdLeft, { n: left })}</b></p>
          <label className="f" htmlFor="pincheck">{x.holdPin}</label>
          <input ref={inp} className="t pin" id="pincheck" inputMode="numeric" type="password" maxLength={4} value={typed} onChange={(e) => check(e.target.value.replace(/\D/g, ''))} autoComplete="off" />
        </div>
      )}
    </div>
  )
}

/* -------------------------------------------------------- Фейковый звонок */
export function FakeCall({ x, toast }) {
  const [delay, setDelay] = useState(10)
  const [state, setState] = useState(null) // null | {wait} | 'ring' | {talk}
  const audio = useRef(null)
  useEffect(() => {
    if (state?.wait === undefined) return
    if (state.wait <= 0) { setState('ring'); return }
    const id = setTimeout(() => setState({ wait: state.wait - 1 }), 1000)
    return () => clearTimeout(id)
  }, [state])
  useEffect(() => {
    if (state !== 'ring') return
    const stop = ring(); navigator.vibrate?.([600, 400, 600, 400, 600, 400, 600])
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
        <button className="btn primary grow" onClick={() => { setState({ wait: delay }); toast(f(x.fakeSoon, { n: delay })) }}>{state?.wait ? f(x.fakeSoon, { n: state.wait }) : x.fakeStart}</button>
      </div>
      {(state === 'ring' || state?.talk !== undefined) && createPortal(
        <div className="fakecall" role="dialog" aria-label={x.incoming}>
          <div className="avatar">{x.caller[0]}</div>
          <div className="who">{x.caller}</div>
          <div className="sub">{state === 'ring' ? `${x.incoming} · ${x.mobile}` : mmss(state.talk)}</div>
          <div className="callbtns">
            <button className="cbtn no" onClick={() => setState(null)} aria-label={x.decline}>✕<span>{x.decline}</span></button>
            {state === 'ring' && <button className="cbtn yes" onClick={() => setState({ talk: 0 })} aria-label={x.accept}>✆<span>{x.accept}</span></button>}
          </div>
        </div>, document.body
      )}
    </div>
  )
}

// Рингтон через WebAudio — без файлов
function ring() {
  let ctx, timer, alive = true
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)()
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
  return () => { alive = false; clearTimeout(timer); try { ctx?.close() } catch { /* */ } }
}

/* -------------------------------------------------------------- Скрытый SOS */
const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)
const PHRASE = /(umida|умида|умид)\W*(yordam|ёрдам|йордам|помоги|помогите|help)/i

export function useHiddenSos(onSos, voiceOn, lang) {
  const presses = useRef([])
  useEffect(() => {
    const onKey = (e) => {
      if (!['AudioVolumeDown', 'VolumeDown', 'ArrowDown'].includes(e.key)) return
      if (e.key === 'ArrowDown' && /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) return
      const now = Date.now()
      presses.current = [...presses.current.filter((t) => now - t < 1500), now]
      if (presses.current.length >= 3) { presses.current = []; onSos('hidden') }
    }
    addEventListener('keydown', onKey); return () => removeEventListener('keydown', onKey)
  }, [onSos])
  useEffect(() => {
    if (!voiceOn || !SR) return
    let rec, stopped = false
    const start = () => {
      rec = new SR(); rec.lang = lang === 'uz' ? 'uz-UZ' : 'ru-RU'; rec.continuous = true; rec.interimResults = true
      rec.onresult = (ev) => {
        const txt = Array.from(ev.results).map((r) => r[0].transcript).join(' ')
        if (PHRASE.test(txt)) { stopped = true; rec.stop(); onSos('hidden') }
      }
      rec.onend = () => { if (!stopped) setTimeout(() => { try { start() } catch { /* */ } }, 300) }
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
      {voice && SR && <p className="small muted">● {x.voiceOn}</p>}
      <label className="row small" style={{ margin: '8px 0 0' }}>
        <input type="checkbox" checked={rec} onChange={(e) => setRec(e.target.checked)} /> ⏺ {x.recTitle}
      </label>
      <p className="small muted" style={{ marginTop: 4 }}>{x.recIntro}</p>
    </div>
  )
}

/* ----------------------------------------------- Аудиозапись после SOS (30 с) */
export async function recordAudio(seconds = 30) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  const mr = new MediaRecorder(stream), chunks = []
  mr.ondataavailable = (e) => e.data.size && chunks.push(e.data)
  return new Promise((resolve) => {
    mr.onstop = () => { stream.getTracks().forEach((t) => t.stop()); resolve(URL.createObjectURL(new Blob(chunks, { type: mr.mimeType || 'audio/webm' }))) }
    mr.start(); setTimeout(() => mr.state !== 'inactive' && mr.stop(), seconds * 1000)
  })
}
