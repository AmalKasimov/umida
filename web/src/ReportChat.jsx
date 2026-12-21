import { useEffect, useRef, useState } from 'react'
import { parseMessage, incidentDate, TYPES } from './intake.js'
import { fmt, loc, streetName } from './i18n.js'

const tkTime = () => { try { return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Tashkent' }).format(new Date()) } catch { return new Date().toTimeString().slice(0, 5) } }
const pad = (h, m = 0) => String(h).padStart(2, '0') + ':' + String(m || 0).padStart(2, '0')

const TX = {
  ru: {
    title: 'Расскажите, что случилось',
    intro: 'Напишите обычными словами — где, когда и что произошло. ИИ-помощник поймёт место, время и тип происшествия, поставит анонимную отметку на карту и, если захотите, подготовит обращение в нужную службу.',
    priv: 'Текст разбирается прямо на устройстве и никуда не отправляется. На карту попадает только точка, час и тип — без имени и телефона.',
    examples: ['Вчера вечером у метро Ойбек за мной шёл мужчина', 'На Бродвее темно, фонари не горят', 'В 10 вечера на улице Шота Руставели пьяная компания приставала'],
    ph: 'Что случилось? Где и когда?',
    send: 'Отправить', newChat: 'Новое сообщение',
    understood: 'Вот что удалось понять:', place: 'Место', time: 'Время', type: 'Что случилось',
    now: 'сейчас', today: 'сегодня', yesterday: 'вчера', before: 'позавчера', approx: 'около',
    assumedNow: 'Время не указано — считаю, что только что. Если было раньше, напишите, например «вчера в 22:00».',
    unclear: 'Не удалось понять сообщение. Опишите, что случилось, где и когда — например: «вчера около 22:00 у метро Чорсу ко мне приставал мужчина».',
    askPlace: 'Где это было? Напишите улицу, станцию метро или ориентир — или укажите точку на карте.',
    askType: 'Что именно произошло? Выберите или напишите своими словами.',
    pickMap: '📍 Указать на карте', here: '🎯 Я сейчас там',
    confirm: 'Добавить анонимную отметку', fix: 'Исправить', showMap: 'Показать на карте',
    added: 'Отметка добавлена, прогноз для этого места на {h} обновлён — он виден и в «Панели ОВД». В MVP отметка хранится только на этом устройстве; в пилоте её увидят ОВД и хокимият.',
    offer: 'Подготовить обращение в {svc}? Отправите его вы сами — Umida ничего не отправляет без вас.',
    yes: 'Да, подготовить', no: 'Нет, спасибо', noThanks: 'Хорошо. Если передумаете — нажмите «Подготовить обращение» выше.',
    svc: { police: 'органы внутренних дел (участковый инспектор профилактики)', hokim: 'хокимият района (освещение и благоустройство)' },
    appealTitle: 'Черновик обращения — проверьте и при желании дополните',
    copy: 'Скопировать', copied: 'Текст обращения скопирован', copyFail: 'Не удалось скопировать — выделите текст вручную', shareBtn: 'Поделиться', call: 'Позвонить 102',
    care: 'Нам очень жаль, что это произошло. Вы в этом не виноваты.',
    urgent: 'Если вам угрожает опасность прямо сейчас — нажмите SOS или звоните 102. Отметку и обращение можно сделать потом.',
    sos: 'SOS', mapHint: 'Нажмите на карте, где это произошло',
    types: { attack: 'нападение, насилие', rob: 'кража / грабёж', follow: 'преследование', harass: 'приставания, домогательства', expose: 'непристойное поведение', group: 'опасная группа людей', dark: 'темно, нет освещения', empty: 'безлюдное место' },
    hereName: 'ваше местоположение', mapPoint: 'точка на карте', near: 'у',
    geoFail: 'Не удалось определить местоположение — укажите точку на карте',
    appeal: (a) => `Обращение\n\n${a.date} около ${a.time} ${a.where} произошёл случай: ${a.what}.\n\nОписание: «${a.text}»\n\nПрошу ${a.ask}.\n\nКонтакт для обратной связи (по желанию): ____________\n\nМесто отмечено анонимно в Umida (≈ ${a.lat}, ${a.lng}).`,
    ask: { police: 'проверить это место и усилить профилактику и патрулирование в это время суток', hokim: 'восстановить уличное освещение на этом участке' },
    whereFmt: (p) => (p.kind === 'metro' ? `у станции метро «${p.label}»` : p.kind === 'street' ? `на ${p.label}` : p.kind === 'landmark' ? `в районе «${p.label}»` : `в точке ${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}`),
  },
  uz: {
    title: 'Nima bo\'lganini yozing',
    intro: "Oddiy so'zlar bilan yozing — qayerda, qachon va nima bo'ldi. Sun'iy intellekt yordamchisi joy, vaqt va hodisa turini tushunadi, xaritaga anonim belgi qo'yadi va xohlasangiz, kerakli xizmatga murojaat tayyorlaydi.",
    priv: "Matn qurilmaning o'zida tahlil qilinadi va hech qayerga yuborilmaydi. Xaritaga faqat nuqta, soat va tur tushadi — ism va telefonsiz.",
    examples: ['Kecha kechqurun Oybek metrosi yonida ortimdan bir erkak yurdi', "Sayilgohda qorong'i, chiroqlar yonmayapti", "Hozir Chilonzor metrosi yonida bir guruh yigitlar gap otishyapti"],
    ph: "Nima bo'ldi? Qayerda va qachon?",
    send: 'Yuborish', newChat: 'Yangi xabar',
    understood: 'Mana nimani tushundim:', place: 'Joy', time: 'Vaqt', type: 'Nima bo\'ldi',
    now: 'hozir', today: 'bugun', yesterday: 'kecha', before: 'o\'tgan kuni', approx: 'taxminan',
    assumedNow: "Vaqt ko'rsatilmagan — hozirgina deb hisoblayman. Avvalroq bo'lgan bo'lsa, masalan «kecha soat 22:00 da» deb yozing.",
    unclear: "Tushunmadim. Nima bo'lganini, qayerda va qachon ekanini yozing — masalan: «kecha soat 22:00 atrofida Chorsu metrosi yonida bir erkak menga yopishdi».",
    askPlace: "Bu qayerda bo'ldi? Ko'cha, metro bekati yoki mo'ljalni yozing — yoki xaritada nuqtani ko'rsating.",
    askType: "Aynan nima bo'ldi? Tanlang yoki o'z so'zlaringiz bilan yozing.",
    pickMap: '📍 Xaritada ko\'rsatish', here: '🎯 Hozir o\'sha yerdaman',
    confirm: "Anonim belgi qo'shish", fix: 'Tuzatish', showMap: "Xaritada ko'rsatish",
    added: "Belgi qo'shildi. Bu joy uchun {h} dagi xavf prognozi yangilandi — u «IIO paneli»da ham ko'rinadi. MVPda belgi faqat shu qurilmada saqlanadi; pilotda uni IIO va hokimiyat ko'radi.",
    offer: "Murojaat tayyorlaymi? Qabul qiluvchi: {svc}. Uni o'zingiz yuborasiz — Umida sizsiz hech narsa yubormaydi.",
    yes: 'Ha, tayyorlang', no: "Yo'q, rahmat", noThanks: "Yaxshi. Fikringiz o'zgarsa — yuqoridagi «Murojaat tayyorlash» tugmasini bosing.",
    svc: { police: 'ichki ishlar organlari (profilaktika inspektori)', hokim: 'tuman hokimiyati (yoritish va obodonlashtirish)' },
    appealTitle: "Murojaat qoralamasi — tekshiring va xohlasangiz to'ldiring",
    copy: 'Nusxalash', copied: 'Murojaat matni nusxalandi', copyFail: "Nusxalab bo'lmadi — matnni qo'lda belgilang", shareBtn: 'Ulashish', call: "102 ga qo'ng'iroq",
    care: "Bu sodir bo'lganidan juda afsusdamiz. Bunda sizning aybingiz yo'q.",
    urgent: "Agar hozir xavf tug'ilgan bo'lsa — SOS tugmasini bosing yoki 102 ga qo'ng'iroq qiling. Belgi va murojaatni keyin qilish mumkin.",
    sos: 'SOS', mapHint: "Xaritada hodisa joyini bosing",
    types: { attack: "hujum, zo'ravonlik", rob: "o'g'irlik / talonchilik", follow: "ta'qib qilish", harass: 'shilqimlik, bezovta qilish', expose: 'odobsiz xatti-harakat', group: 'xavfli guruh', dark: "qorong'i, yoritilmagan", empty: 'odamsiz joy' },
    hereName: 'sizning joylashuvingiz', mapPoint: 'xaritadagi nuqta', near: '',
    geoFail: "Joylashuvni aniqlab bo'lmadi — xaritada nuqtani ko'rsating",
    appeal: (a) => `Murojaat\n\n${a.date} soat ${a.time} atrofida ${a.where} hodisa yuz berdi: ${a.what}.\n\nTavsif: «${a.text}»\n\nIltimos, ${a.ask}.\n\nAloqa uchun (ixtiyoriy): ____________\n\nJoy Umida'da anonim belgilangan (≈ ${a.lat}, ${a.lng}).`,
    ask: { police: "ushbu joyni tekshirib, kunning shu vaqtida profilaktika va patrulni kuchaytirishingizni", hokim: "ushbu qismda ko'cha yoritilishini tiklashingizni" },
    whereFmt: (p) => (p.kind === 'metro' ? `«${loc(p.label, 'uz')}» metro bekati yonida` : p.kind === 'street' ? `${streetName(p.label, 'uz')} bo'ylab` : p.kind === 'landmark' ? `«${loc(p.label, 'uz')}» hududida` : `${p.lat.toFixed(4)}, ${p.lng.toFixed(4)} nuqtada`),
  },
}

export default function ReportChat({ D, G, t, lang, nowH, chat, setChat, addReport, setFlyTo, setMode, mapPick, setMapPick, toast, sos }) {
  const x = TX[lang]
  const [text, setText] = useState('')
  const end = useRef(null)
  const { msgs, cur } = chat
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' }) }, [msgs.length])

  const push = (...m) => setChat((c) => ({ ...c, msgs: [...c.msgs, ...m] }))
  const placeLabel = (p) => (p.kind === 'here' ? x.hereName : p.kind === 'map' ? x.mapPoint : p.kind === 'street' ? streetName(p.label, lang) : p.kind === 'metro' ? `${t.metro} ${loc(p.label, lang)}` : loc(p.label, lang))
  const timeLabel = (tm) => tm.now ? x.now : `${tm.day === -1 ? x.yesterday : tm.day === -2 ? x.before : tm.day < -2 ? incidentDate(tm.day) : x.today}, ${tm.approx ? x.approx + ' ' : ''}${pad(tm.h, tm.mm)}`

  // после каждого шага решаем, что спросить дальше
  const next = (p) => {
    const out = []
    // точку с карты подписываем ближайшей улицей
    if (p.place?.kind === 'map' && G?.streetAt) { const s = G.streetAt(p.place); if (s) p = { ...p, place: { ...p.place, kind: 'street', label: s } } }
    if (p.urgent && !p.urgentShown) { out.push({ who: 'bot', kind: 'urgent', care: p.types.some((q) => q.id === 'attack') }); p.urgentShown = true }
    if (!p.place || p.place.kind === 'here') out.push({ who: 'bot', kind: 'askPlace', here: p.place?.kind === 'here' })
    else if (!p.type) out.push({ who: 'bot', kind: 'askType' })
    else out.push({ who: 'bot', kind: 'summary', p: { ...p } })
    setChat((c) => ({ cur: p, msgs: [...c.msgs, ...out] }))
  }

  const send = (s) => {
    const v = (s ?? text).trim(); if (!v) return
    setText('')
    const open = cur && !cur.done ? cur : null // отметка уже добавлена → это новое происшествие
    const p = parseMessage(v, { D, G, nowH }, open || {})
    if (open?.urgentShown) p.urgentShown = true
    // первое сообщение без места, времени и типа (например «asdf» или «привет») — честно говорим, что не поняли
    if (!open && !p.place && !p.types.length && !p.time.given && !p.urgent) {
      setChat((c) => ({ ...c, msgs: [...c.msgs, { who: 'me', text: v }, { who: 'bot', kind: 'unclear' }] }))
      return
    }
    setChat((c) => ({ ...c, msgs: [...c.msgs, { who: 'me', text: v }] }))
    setTimeout(() => next(p), 350)
  }

  // точка, выбранная на карте, возвращается в разговор
  useEffect(() => {
    if (!mapPick || !cur) return
    setMapPick(null)
    next({ ...cur, place: { kind: 'map', lat: mapPick.lat, lng: mapPick.lng } })
  }, [mapPick])

  const useHere = () => {
    const fail = () => { toast(x.geoFail); setMode('chatpick') }
    if (!navigator.geolocation) return fail()
    navigator.geolocation.getCurrentPosition((g) => {
      const pos = { lat: g.coords.latitude, lng: g.coords.longitude }
      if (D.cellAt(pos.lat, pos.lng) < 0) return fail()
      next({ ...cur, place: { kind: 'map', ...pos, here: true } })
    }, fail, { enableHighAccuracy: true, timeout: 6000 })
  }
  const pickType = (ty) => next({ ...cur, type: ty, types: [ty, ...(cur.types || []).filter((q) => q.id !== ty.id)] })

  const confirm = (p) => {
    const h = p.time.now ? nowH : p.time.h
    addReport({ lat: +p.place.lat.toFixed(4), lng: +p.place.lng.toFixed(4), h, c: p.type.c, src: 'chat', ts: Date.now() })
    setFlyTo({ lat: p.place.lat, lng: p.place.lng, zoom: 15 })
    setChat((c) => ({ cur: { ...p, done: true }, msgs: [...c.msgs, { who: 'bot', kind: 'added', h }, { who: 'bot', kind: 'offer', p }] }))
  }
  const makeAppeal = (p) => {
    const tm = p.time, svc = p.type.svc
    const a = {
      date: incidentDate(tm.now ? 0 : tm.day), time: tm.now ? tkTime() : pad(tm.h, tm.mm),
      where: p.place.kind === 'map' ? x.whereFmt({ kind: 'pt', lat: p.place.lat, lng: p.place.lng }) : x.whereFmt(p.place),
      what: p.types.map((q) => x.types[q.id]).join(', '), text: p.text, ask: x.ask[svc], lat: p.place.lat.toFixed(4), lng: p.place.lng.toFixed(4),
    }
    push({ who: 'bot', kind: 'appeal', body: x.appeal(a), svc, person: p.type.person })
  }

  const restart = () => setChat({ msgs: [], cur: null })

  return (
    <section className="chat">
      <h2>{x.title}</h2>
      <p className="muted">{x.intro}</p>
      {msgs.length === 0 && (
        <div className="examples">
          {x.examples.map((e, k) => <button key={k} className="btn chip" onClick={() => send(e)}>{e}</button>)}
        </div>
      )}
      <div className="msgs" aria-live="polite">
        {msgs.map((m, k) => <Msg key={k} {...{ m, x, t, placeLabel, timeLabel, setFlyTo, setMode, useHere, pickType, confirm, makeAppeal, push, toast, sos, last: k === msgs.length - 1 }} />)}
        <div ref={end} />
      </div>
      <form className="composer" onSubmit={(e) => { e.preventDefault(); send() }}>
        <textarea value={text} rows={2} placeholder={x.ph} aria-label={x.ph} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} />
        <button className="btn primary" type="submit" disabled={!text.trim()}>{x.send}</button>
      </form>
      {msgs.length > 0 && <button className="linkbtn" onClick={restart}>{x.newChat}</button>}
      <p className="priv">🔒 {x.priv}</p>
    </section>
  )
}

function Msg({ m, x, t, placeLabel, timeLabel, setFlyTo, setMode, useHere, pickType, confirm, makeAppeal, push, toast, sos, last }) {
  if (m.who === 'me') return <div className="bubble mine">{m.text}</div>
  if (m.kind === 'urgent') return (
    <div className="bubble bot urgent">
      {m.care && <p><b>{x.care}</b></p>}
      <p>{x.urgent}</p>
      <div className="row"><button className="btn danger" onClick={sos}>{x.sos}</button><a className="btn" href="tel:102">{x.call}</a></div>
    </div>
  )
  if (m.kind === 'unclear') return <div className="bubble bot">{x.unclear}</div>
  if (m.kind === 'askPlace') return (
    <div className="bubble bot">
      <p>{x.askPlace}</p>
      {last && <div className="row"><button className="btn" onClick={() => setMode('chatpick')}>{x.pickMap}</button><button className="btn" onClick={useHere}>{x.here}</button></div>}
    </div>
  )
  if (m.kind === 'askType') return (
    <div className="bubble bot">
      <p>{x.askType}</p>
      {last && <div className="chips">{TYPE_LIST.map((ty) => <button key={ty.id} className="btn chip" onClick={() => pickType(ty)}>{x.types[ty.id]}</button>)}</div>}
    </div>
  )
  if (m.kind === 'summary') {
    const p = m.p
    return (
      <div className="bubble bot">
        <p><b>{x.understood}</b></p>
        <dl className="parsed">
          <dt>📍 {x.place}</dt><dd>{placeLabel(p.place)} <button className="linkbtn" onClick={() => setFlyTo({ lat: p.place.lat, lng: p.place.lng, zoom: 15 })}>{x.showMap}</button></dd>
          <dt>🕘 {x.time}</dt><dd>{timeLabel(p.time)}</dd>
          <dt>🏷 {x.type}</dt><dd>{p.types.map((q) => x.types[q.id]).join(', ')}</dd>
        </dl>
        {!p.time.given && <p className="muted small">{x.assumedNow}</p>}
        {last && <div className="row"><button className="btn primary" onClick={() => confirm(p)}>{x.confirm}</button><button className="btn" onClick={() => setMode('chatpick')}>{x.fix}: {x.place.toLowerCase()}</button></div>}
      </div>
    )
  }
  if (m.kind === 'added') return <div className="bubble bot ok">✓ {fmt(x.added, { h: String(m.h).padStart(2, '0') + ':00' })}</div>
  if (m.kind === 'offer') return (
    <div className="bubble bot">
      <p>{fmt(x.offer, { svc: x.svc[m.p.type.svc] })}</p>
      <div className="row"><button className="btn primary" onClick={() => makeAppeal(m.p)}>{x.yes}</button>{last && <button className="btn" onClick={() => push({ who: 'bot', kind: 'text', text: x.noThanks })}>{x.no}</button>}</div>
    </div>
  )
  if (m.kind === 'appeal') return <Appeal {...{ m, x, toast }} />
  return <div className="bubble bot">{m.text}</div>
}

function Appeal({ m, x, toast }) {
  const [body, setBody] = useState(m.body)
  const copy = async () => { try { await navigator.clipboard.writeText(body); toast(x.copied) } catch { toast(x.copyFail) } }
  const share = () => navigator.share?.({ text: body }).catch(() => {})
  return (
    <div className="bubble bot appeal">
      <p><b>{x.appealTitle}</b></p>
      <p className="muted small">→ {x.svc[m.svc]}</p>
      <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={10} aria-label={x.appealTitle} />
      <div className="row">
        <button className="btn primary" onClick={copy}>{x.copy}</button>
        {navigator.share && <button className="btn" onClick={share}>{x.shareBtn}</button>}
        {m.person && <a className="btn" href="tel:102">{x.call}</a>}
      </div>
    </div>
  )
}

const TYPE_LIST = TYPES
