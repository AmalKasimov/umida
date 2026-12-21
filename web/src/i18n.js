// Тексты интерфейса: русский (по умолчанию) и узбекский (латиница)
export const T = {
  ru: {
    tagline: 'Безопасный путь · ИИ-прогноз риска',
    demo: 'Демо-данные',
    demoTitle: 'Все показатели синтетические и будут заменены данными пилота',
    night: 'Ночь', dusk: 'Сумерки', day: 'День',
    tabs: { map: 'Карта', route: 'Маршрут', report: 'Сообщить', safe: 'Защита', police: 'Панель ОВД' },
    mapTitle: 'Карта риска — Ташкент',
    mapIntro: 'Город разбит на ячейки 250×250 м. Для каждой ячейки и каждого часа модель LightGBM прогнозирует риск уличного домогательства. Нажмите на ячейку — увидите, почему.',
    pickCell: 'Выберите ячейку', pickCellHint: 'Нажмите на любое место карты.',
    cell: 'Ячейка', riskIndex: 'индекс риска', cityAvg: 'в среднем по городу', prob: 'вероятность инцидента за час',
    contrib: 'Вклад факторов (SHAP)',
    contribNote: 'Красный — повышает риск, зелёный — снижает. Значения SHAP в лог-шансах относительно базового уровня модели.',
    recommended: 'Рекомендуемая мера:',
    scary: 'Здесь страшно', scaryHint: 'Нажмите на карте место, где страшно — отметка анонимна',
    scaryDone: 'Анонимная отметка добавлена — прогноз обновлён',
    places: 'Места «Call Umida»',
    privacy: 'Отметки анонимны: имя, телефон и ID устройства не сохраняются. Распознавание лиц не используется — с камер берётся только число людей.',
    howTitle: 'Как работает модель?',
    how1: 'Обучение: синтетический набор {rows} строк (ячейка × час × день), LightGBM, {trees} деревьев, ROC-AUC = {auc} на отложенной выборке.',
    how0: 'Откуда данные: улицы — настоящие (OpenStreetMap). Освещённость, поток людей, инциденты и места «Call Umida» в MVP смоделированы и не описывают реальные улицы. В пилоте: ночные снимки VIIRS, данные о фонарях, счётчики людей, отметки жителей.',
    how2: 'Объяснение: SHAP TreeExplainer — для каждой ячейки и часа видно, сколько добавил каждый фактор.',
    how3: 'Новые отметки граждан учитываются сразу (локальная поправка), полное переобучение — по расписанию.',
    lightDay: 'днём — естественный свет', lit: 'освещено', ppl: 'чел/ч',
    reportsNear: 'плотность отметок', none: '—',
    routeTitle: 'Безопасный маршрут',
    routeIntro: 'Не самый короткий, а самый безопасный путь. A* с весом риска ведёт по освещённым и людным улицам и обязательно через открытое место «Call Umida».',
    from: 'Откуда', to: 'Куда', notSet: 'не выбрано', onMap: 'На карте',
    pickA: 'Нажмите на карте точку отправления (A)', pickB: 'Нажмите на карте точку назначения (B)',
    demoRoute: 'Демо',
    asOf: 'Прогноз на {h}',
    vsShort: 'Безопасный маршрут по сравнению с кратчайшим',
    min: 'мин', km: 'км', avgRisk: 'средний риск', maxRisk: 'макс.',
    safeRoute: 'Безопасный', shortRoute: 'Кратчайший',
    via: 'Через место «Call Umida»:', alongRoute: 'Открытых мест «Call Umida» по пути: {n}',
    startWatch: 'Включить «Проводи меня» для этого маршрута',
    safeTitle: 'SOS и «Проводи меня»',
    safeIntro: 'Геолокация отправляется только при SOS или когда таймер истёк — и только выбранным близким. В MVP отправка показана как демо; в пилоте — через Telegram-бота.',
    contacts: 'Близкие', contactsDefault: 'Мама, Сестра',
    watch: 'Проводи меня',
    watchIntro: 'Поставьте таймер. Если не нажмёте «Я дошла» вовремя, близкие получат сигнал с вашей геолокацией.',
    duration: 'Время в пути', fast: 'Демо-режим: 1 минута = 1 секунда',
    start: 'Запустить', arrived: 'Я дошла', plus5: '+5 мин',
    watchOn: 'Режим «Проводи меня» включён: {c}', arrivedMsg: 'Демо: близкие получили бы «Я дошла ✓»', added5: 'Добавлено 5 минут',
    sosBig: 'SOS — позвать на помощь',
    sosSending: 'Отправляем SOS', sosTo: 'Демо: близкие ({c}) получили бы вашу геолокацию', cancel: 'Отмена', sosCancelled: 'SOS отменён',
    sosSent: 'SOS (демо)', autoSent: 'Автоматический сигнал (демо)', gotMsg: 'Такое сообщение получат близкие (в MVP оно не отправляется — в опасности звоните 102):',
    tgFor: 'Telegram → {c} (демо)',
    msgSos: '🆘 Umida: сигнал SOS!',
    msgWatch: '⚠️ Umida: таймер «Проводи меня» истёк, «Я дошла» не нажата.',
    msgLoc: '📍 Геолокация', msgTime: '🕒 Время', msgSafe: '🛡 Ближайшее открытое безопасное место', msgCall: 'При необходимости: 102 (полиция)',
    call102: 'Позвонить 102', toSafe: 'Маршрут до безопасного места', close: 'Закрыть',
    sentOnce: 'Геолокация используется только для этого сигнала. Фонового слежения нет.', srcGps: 'по GPS', srcWait: 'определяем по GPS…', srcRoute: 'примерно: расчётная точка на маршруте, GPS недоступен', srcA: 'примерно: точка А маршрута, GPS недоступен', srcDemo: 'демо-точка в центре: нет доступа к GPS', geoDenied: 'Нет доступа к геолокации — взята демо-точка в центре. Разрешите доступ в настройках браузера', loadFail: 'Не удалось загрузить данные. Проверьте интернет.', retry: 'Повторить', crash: 'Что-то пошло не так. В опасности звоните 102.', reload: 'Перезагрузить', noFound: 'Ничего не найдено — попробуйте другое название или укажите точку на карте', shortOk: 'Короткий путь здесь уже почти такой же безопасный — обход не нужен.',
    policeTitle: 'Панель ОВД и хокимията',
    policeIntro: 'Топ-10 зон риска на выбранный час и мера по главному фактору SHAP. Час меняется ползунком сверху.',
    kAvg: 'средний индекс риска', kHigh: 'км² зон высокого риска', kOpen: 'мест «Call Umida» открыто',
    top10: 'Топ-10 зон риска', topN: 'Зоны риска: {n}', topNote: 'В этот час заметно опасных зон меньше десяти, поэтому список короче. Больше всего их ночью.', mainFactor: 'Главные факторы',
    hourly: 'Средний риск по городу по часам',
    csv: 'Скачать план патрулей (CSV)',
    hourLabel: 'Час прогноза', reportPdf: 'Отчёт для хокимията (PDF)', popupBlocked: 'Браузер заблокировал окно отчёта — разрешите всплывающие окна',
    policePrivacy: 'Панель показывает только агрегированные анонимные показатели — без персональных данных.',
    near: 'район ст. м. {s}', around: '{a}',
    legend: 'Прогноз риска', low: 'низкий', high: 'высокий', legendPlace: 'Место «Call Umida»',
    open24: 'круглосуточно', open8: '08:00–22:00', openNow: 'сейчас открыто', closedNow: 'сейчас закрыто',
    placeDesc: 'Безопасное место «Call Umida»: персонал поможет, можно подождать и позвонить.',
    levels: ['Низкий', 'Средний', 'Высокий', 'Очень высокий'],
    tags: { light: 'Фонарь', people: 'Патруль', stop_m: 'Патруль', reports: 'Камера', safe_m: 'Партнёр' },
    here: 'Моё местоположение', geoFallback: 'Вы вне зоны покрытия (Ташкент) — взята демо-точка в центре',
    loading: 'Загружаем модель…', play: 'Анимация по часам', lang: 'Язык',
  },
  uz: {
    tagline: "Xavfsiz yo'l · xavfni bashorat qiluvchi SI",
    demo: 'Demo',
    demoTitle: "Barcha ko'rsatkichlar sintetik, pilot ma'lumotlari bilan almashtiriladi",
    night: 'Tun', dusk: "G'ira-shira", day: 'Kun',
    tabs: { map: 'Xarita', route: "Yo'l", report: 'Xabar', safe: 'Himoya', police: 'IIO paneli' },
    mapTitle: 'Xavf xaritasi — Toshkent',
    mapIntro: "Shahar 250×250 m kataklarga bo'lingan. Har bir katak va soat uchun LightGBM modeli ko'cha tazyiqi xavfini bashorat qiladi. Katakni bosing — sababini ko'rasiz.",
    pickCell: 'Katakni tanlang', pickCellHint: 'Xaritadagi istalgan joyni bosing.',
    cell: 'Katak', riskIndex: 'xavf indeksi', cityAvg: "shahar o'rtachasi", prob: 'bir soatda hodisa ehtimoli',
    contrib: 'Omillar hissasi (SHAP)',
    contribNote: "Qizil — xavfni oshiradi, yashil — kamaytiradi. SHAP qiymatlari modelning bazaviy darajasiga nisbatan (logit).",
    recommended: 'Tavsiya etilgan chora:',
    scary: "Bu yerda qo'rqinchli", scaryHint: "Qo'rqinchli joyni xaritada bosing — belgi anonim",
    scaryDone: "Anonim belgi qo'shildi — bashorat yangilandi",
    places: '«Call Umida» joylari',
    privacy: "Belgilar anonim: ism, telefon va qurilma identifikatori saqlanmaydi. Yuzni tanish ishlatilmaydi — kameralardan faqat odamlar soni olinadi.",
    howTitle: 'Model qanday ishlaydi?',
    how1: "O'qitish: {rows} qatorli sintetik to'plam (katak × soat × kun), LightGBM, {trees} ta daraxt, ajratilgan to'plamda ROC-AUC = {auc}.",
    how0: "Ma'lumotlar manbai: ko'chalar — haqiqiy (OpenStreetMap). Yoritilganlik, odamlar oqimi, hodisalar va «Call Umida» joylari MVPda modellashtirilgan va haqiqiy ko'chalarni tasvirlamaydi. Pilotda: VIIRS tungi suratlari, chiroqlar haqidagi ma'lumotlar, odamlar hisoblagichlari, aholi belgilari.",
    how2: "Tushuntirish: SHAP TreeExplainer — har bir katak va soat uchun har bir omil qancha hissa qo'shgani ko'rinadi.",
    how3: "Yangi fuqaro belgilari darhol hisobga olinadi (lokal tuzatish), to'liq qayta o'qitish — jadval bo'yicha.",
    lightDay: 'kunduzi — tabiiy yorug\'lik', lit: 'yoritilgan', ppl: 'kishi/soat',
    reportsNear: 'belgilar zichligi', none: '—',
    routeTitle: "Xavfsiz yo'l",
    routeIntro: "Eng qisqa emas — eng xavfsiz yo'l. Xavf bilan og'irlangan A* yoritilgan, odamli ko'chalar va albatta ochiq «Call Umida» joyi orqali o'tadi.",
    from: 'Qayerdan', to: 'Qayerga', notSet: 'tanlanmagan', onMap: 'Xaritadan',
    pickA: 'Boshlanish nuqtasini (A) xaritada bosing', pickB: 'Manzilni (B) xaritada bosing',
    demoRoute: 'Demo',
    asOf: '{h} holatiga bashorat',
    vsShort: "Xavfsiz yo'l eng qisqa yo'lga nisbatan",
    min: 'daq', km: 'km', avgRisk: "o'rtacha xavf", maxRisk: 'maks.',
    safeRoute: 'Xavfsiz', shortRoute: 'Eng qisqa',
    via: '«Call Umida» joyi orqali:', alongRoute: "Yo'lda ochiq «Call Umida» joylari: {n}",
    startWatch: "Shu yo'l uchun «Kuzatib qo'y»ni yoqish",
    safeTitle: "SOS va «Kuzatib qo'y»",
    safeIntro: "Geolokatsiya faqat SOS bosilganda yoki taymer tugaganda, faqat tanlangan yaqinlarga yuboriladi. MVPda yuborish demo ko'rinishida; pilotda — Telegram-bot orqali.",
    contacts: 'Yaqin kishilar', contactsDefault: 'Onam, Opam',
    watch: "Kuzatib qo'y",
    watchIntro: "Taymer qo'ying. Vaqtida «Yetib keldim» bosmasangiz, yaqinlaringiz joylashuvingiz bilan signal oladi.",
    duration: "Yo'l vaqti", fast: 'Demo rejim: 1 daqiqa = 1 soniya',
    start: 'Boshlash', arrived: 'Yetib keldim', plus5: '+5 daq',
    watchOn: "«Kuzatib qo'y» yoqildi: {c}", arrivedMsg: 'Demo: yaqinlar «Yetib keldim ✓» xabarini olardi', added5: "5 daqiqa qo'shildi",
    sosBig: 'SOS — yordam chaqirish',
    sosSending: 'SOS yuborilmoqda', sosTo: 'Demo: yaqinlaringiz ({c}) joylashuvingizni olardi', cancel: 'Bekor qilish', sosCancelled: 'SOS bekor qilindi',
    sosSent: 'SOS (demo)', autoSent: 'Avtomatik signal (demo)', gotMsg: "Yaqinlaringiz shunday xabar oladi (MVPda yuborilmaydi — xavf bo'lsa 102 ga qo'ng'iroq qiling):",
    tgFor: 'Telegram · {c} uchun (demo)',
    msgSos: '🆘 Umida: SOS signali!',
    msgWatch: "⚠️ Umida: «Kuzatib qo'y» taymeri tugadi, «Yetib keldim» bosilmadi.",
    msgLoc: '📍 Joylashuv', msgTime: '🕒 Vaqt', msgSafe: '🛡 Eng yaqin ochiq xavfsiz joy', msgCall: "Zarur bo'lsa: 102 (politsiya)",
    call102: "102 ga qo'ng'iroq", toSafe: "Xavfsiz joyga yo'l", close: 'Yopish',
    sentOnce: "Joylashuv faqat shu signal uchun ishlatiladi. Fon rejimida kuzatuv yo'q.", srcGps: "GPS bo'yicha", srcWait: 'GPS orqali aniqlanmoqda…', srcRoute: "taxminan: yo'ldagi hisoblangan nuqta, GPS mavjud emas", srcA: "taxminan: yo'lning A nuqtasi, GPS mavjud emas", srcDemo: "markazdagi demo nuqta: GPS'ga ruxsat yo'q", geoDenied: "Joylashuvga ruxsat yo'q — markazdagi demo nuqta olindi. Brauzer sozlamalarida ruxsat bering", loadFail: "Ma'lumotlarni yuklab bo'lmadi. Internetni tekshiring.", retry: 'Qayta urinish', crash: "Nimadir xato ketdi. Xavf bo'lsa 102 ga qo'ng'iroq qiling.", reload: 'Qayta yuklash', noFound: "Hech narsa topilmadi — boshqa nom yozing yoki xaritada nuqtani ko'rsating", shortOk: "Bu yerda qisqa yo'l ham deyarli shunchalik xavfsiz — aylanib o'tish shart emas.",
    policeTitle: 'IIO va hokimiyat paneli',
    policeIntro: "Tanlangan soat uchun top-10 xavfli hudud va asosiy SHAP omili bo'yicha chora. Soat yuqoridagi slayder bilan o'zgaradi.",
    kAvg: "o'rtacha xavf indeksi", kHigh: 'km² yuqori xavfli hudud', kOpen: '«Call Umida» joyi ochiq',
    top10: 'Top-10 xavfli hudud', topN: 'Xavfli hududlar: {n}', topNote: "Bu soatda sezilarli xavfli hududlar o'ntadan kam, shuning uchun ro'yxat qisqaroq. Ular tunda ko'proq.", mainFactor: 'Asosiy omillar',
    hourly: "Shahar bo'yicha o'rtacha xavf, soatlar kesimida",
    csv: 'Patrul rejasini yuklab olish (CSV)',
    hourLabel: 'Bashorat soati', reportPdf: 'Hokimiyat uchun hisobot (PDF)', popupBlocked: 'Brauzer hisobot oynasini blokladi — qalqib chiquvchi oynalarga ruxsat bering',
    policePrivacy: "Panel faqat agregatlangan anonim ko'rsatkichlarni ko'rsatadi — shaxsiy ma'lumotlarsiz.",
    near: '{s} metro bekati atrofi', around: '{a}',
    legend: 'Bashorat qilingan xavf', low: 'past', high: 'yuqori', legendPlace: '«Call Umida» joyi',
    open24: '24/7 ochiq', open8: '08:00–22:00', openNow: 'hozir ochiq', closedNow: 'hozir yopiq',
    placeDesc: "«Call Umida» xavfsiz joyi: xodimlar yordam beradi, kutish va qo'ng'iroq qilish mumkin.",
    levels: ['Past', "O'rta", 'Yuqori', 'Juda yuqori'],
    tags: { light: 'Chiroq', people: 'Patrul', stop_m: 'Patrul', reports: 'Kamera', safe_m: 'Hamkor' },
    here: 'Mening joylashuvim', geoFallback: 'Siz qamrov hududidan tashqaridasiz (Toshkent) — markazdagi demo nuqta olindi',
    loading: 'Model yuklanmoqda…', play: "Soatlar bo'yicha animatsiya", lang: 'Til',
  },
}

export const FEATURE_TEXT = {
  ru: {
    light: { name: 'Освещённость', action: 'Поставить фонари' },
    people: { name: 'Поток людей', action: 'Включить в маршрут патруля' },
    stop_m: { name: 'Остановки и метро', action: 'Патруль у остановки' },
    reports: { name: 'Отметки граждан', action: 'Установить камеру' },
    safe_m: { name: 'До безопасного места', action: 'Подключить партнёра «Call Umida»' },
  },
  uz: {
    light: { name: 'Yoritilganlik', action: "Ko'cha chiroqlarini o'rnatish" },
    people: { name: 'Odamlar oqimi', action: "Patrul yo'nalishiga kiritish" },
    stop_m: { name: 'Bekat va metro', action: 'Bekat yonida patrul' },
    reports: { name: 'Fuqaro belgilari', action: "Videokamera o'rnatish" },
    safe_m: { name: 'Xavfsiz joygacha', action: '«Call Umida» hamkorini jalb qilish' },
  },
}

const PLACE_UZ = { 'Супермаркет': 'Supermarket', 'Кафе': 'Kafe', 'Аптека': 'Dorixona', 'Отель': 'Mehmonxona', 'АЗС': "Yoqilg'i shoxobchasi", 'ТЦ': 'Savdo markazi' }
export const placeName = (p, lang) => (lang === 'uz' ? p.name.replace(p.type, PLACE_UZ[p.type] || p.type) : p.name)

export const fmt = (s, vars = {}) => s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '')

// ---- Тексты навигации, онбординга и поиска (добавлены к основным словарям)
const X = {
  ru: {
    contribNote: 'Красный — фактор повышает риск, зелёный — снижает (по объяснению SHAP).',
    routeIntro: 'Маршрут строится по реальным улицам и тротуарам (OpenStreetMap): не самый короткий, а самый безопасный — по освещённым и людным улицам и через открытое место «Call Umida».',
    effect: ['сильно снижает', 'снижает', 'почти не влияет', 'повышает', 'сильно повышает'],
    searchFrom: 'Откуда: улица, метро или место', searchTo: 'Куда: улица, метро или место',
    myPlace: 'Моё местоположение', street: 'улица', metro: 'метро', clear: 'Очистить',
    streetsLoading: 'Загружаю карту улиц…', noRoute: 'Не удалось проложить путь между точками — выберите точки ближе к улицам.',
    steps: 'Пошагово', startNav: 'Начать навигацию', navEnd: 'Завершить', arriveAt: 'Прибытие',
    left: 'осталось', inM: 'через {d}', thenOn: 'по', offRoute: 'Вы ушли с маршрута', reroute: 'Перестроить',
    navSim: 'Демо-навигация: движение по маршруту симулируется (вы не в Ташкенте или GPS недоступен).',
    navGps: 'Навигация по GPS. Координаты остаются на устройстве.',
    navWatch: '«Проводи меня» включён: {c} получат сигнал, если вы не дойдёте вовремя.',
    arrivedNav: 'Вы на месте! Демо: близкие получили бы «Я дошла» ✓',
    nearestSafe: 'Ближайшее открытое место «Call Umida»',
    extTitle: 'Удобнее в своей навигации?', extYandex: 'Яндекс Карты', extGoogle: 'Google Maps',
    extEscort: 'Включить «Проводи меня» — таймер и SOS продолжат работать в Umida',
    extEscortOn: '«Проводи меня» включён — когда дойдёте, нажмите «Я дошла» во вкладке «Защита»',
    extNote: 'Маршрут откроется через место «Call Umida» и ключевые повороты безопасного пути. Между ними карта ведёт по своим правилам, поэтому путь может немного отличаться.',
    catTitle: 'Что здесь не так?', catHint: 'Выберите причину — это поможет подобрать меру (фонарь, патруль, камера). Отметка анонимна.',
    cats: ['🌑 Темно', '👣 Преследуют / пристают', '🚷 Безлюдно', '👥 Группа людей', '❓ Другое'],
    myReports: 'Ваших отметок: {n}', clearReports: 'удалить', citizenTitle: 'Анонимные отметки граждан (по причинам)',
    voice: 'Голосовые подсказки', share: 'Поделиться', shareText: 'Мой безопасный маршрут в Umida', copied: 'Ссылка на маршрут скопирована',
    navStopped: 'Навигация завершена, «Проводи меня» выключен',
    sharedOnly: 'Только «Проводи меня»', nowBtn: 'Сейчас',
    help: 'Как пользоваться', next: 'Далее', go: 'Начать', skip: 'Пропустить',
    onb: [
      ['Карта риска', 'Цвет ячейки — прогноз риска на выбранный час. Двигайте ползунок времени вверху: ночью риск растёт. Нажмите на ячейку — Umida объяснит, почему там опасно.'],
      ['Безопасный маршрут', 'Во вкладке «Маршрут» укажите, куда идёте. Umida проведёт по освещённым людным улицам через открытое место «Call Umida» и даст пошаговые подсказки.'],
      ['Вы не одна', '«Проводи меня» сообщит близким, если вы не дошли вовремя. Красная кнопка SOS готовит сигнал с геолокацией за 3 секунды (в MVP — демо, без отправки). Отметка «Здесь страшно» — анонимна.'],
    ],
    eta: 'мин', walkTime: 'пешком',
    tellBtn: 'Расскажите, что случилось — ИИ поставит отметку', chatPickHint: 'Нажмите на карте, где это произошло',
  },
  uz: {
    contribNote: 'Qizil — omil xavfni oshiradi, yashil — kamaytiradi (SHAP tushuntirishi bo\'yicha).',
    routeIntro: "Yo'l haqiqiy ko'chalar va trotuarlar bo'yicha (OpenStreetMap) quriladi: eng qisqa emas, eng xavfsiz — yoritilgan, odamli ko'chalar va ochiq «Call Umida» joyi orqali.",
    effect: ['kuchli kamaytiradi', 'kamaytiradi', 'deyarli ta\'sir qilmaydi', 'oshiradi', 'kuchli oshiradi'],
    searchFrom: "Qayerdan: ko'cha, metro yoki joy", searchTo: "Qayerga: ko'cha, metro yoki joy",
    myPlace: 'Mening joylashuvim', street: "ko'cha", metro: 'metro', clear: 'Tozalash',
    streetsLoading: "Ko'chalar xaritasi yuklanmoqda…", noRoute: "Nuqtalar orasida yo'l topilmadi — ko'chaga yaqinroq nuqtani tanlang.",
    steps: 'Qadamma-qadam', startNav: 'Navigatsiyani boshlash', navEnd: 'Tugatish', arriveAt: 'Yetib borish',
    left: 'qoldi', inM: '{d} dan keyin', thenOn: "bo'ylab", offRoute: "Siz yo'ldan chiqdingiz", reroute: 'Qayta qurish',
    navSim: "Demo-navigatsiya: harakat simulyatsiya qilinadi (siz Toshkentda emassiz yoki GPS mavjud emas).",
    navGps: 'GPS navigatsiya. Koordinatalar qurilmada qoladi.',
    navWatch: "«Kuzatib qo'y» yoqildi: vaqtida yetib bormasangiz, {c} signal oladi.",
    arrivedNav: 'Yetib keldingiz! Demo: yaqinlar «Yetib keldim ✓» xabarini olardi',
    nearestSafe: 'Eng yaqin ochiq «Call Umida» joyi',
    extTitle: "O'zingizning navigatoringizda qulayroqmi?", extYandex: 'Yandex Xaritalar', extGoogle: 'Google Maps',
    extEscort: "«Kuzatib qo'y»ni yoqish — taymer va SOS Umida'da ishlashda davom etadi",
    extEscortOn: "«Kuzatib qo'y» yoqildi — yetib borganingizda «Himoya» bo'limida «Yetib keldim»ni bosing",
    extNote: "Yo'l «Call Umida» joyi va xavfsiz yo'lning asosiy burilishlari orqali ochiladi. Ular orasida xarita o'z qoidalari bo'yicha olib boradi, shuning uchun yo'l biroz farq qilishi mumkin.",
    catTitle: 'Bu yerda nima muammo?', catHint: "Sababni tanlang — bu chorani tanlashga yordam beradi (chiroq, patrul, kamera). Belgi anonim.",
    cats: ['🌑 Qorong\'i', '👣 Ta\'qib qilishmoqda', '🚷 Odamsiz', '👥 Bir guruh odamlar', '❓ Boshqa'],
    myReports: 'Sizning belgilaringiz: {n}', clearReports: "o'chirish", citizenTitle: 'Fuqarolarning anonim belgilari (sabablar bo\'yicha)',
    voice: 'Ovozli ko\'rsatmalar', share: 'Ulashish', shareText: "Umida'dagi xavfsiz yo'lim", copied: "Yo'l havolasi nusxalandi",
    navStopped: "Navigatsiya tugadi, «Kuzatib qo'y» o'chirildi",
    sharedOnly: "Faqat «Kuzatib qo'y»", nowBtn: 'Hozir',
    help: 'Qanday foydalanish', next: 'Keyingi', go: 'Boshlash', skip: "O'tkazib yuborish",
    onb: [
      ['Xavf xaritasi', "Katak rangi — tanlangan soat uchun xavf prognozi. Yuqoridagi vaqt slayderini suring: kechasi xavf oshadi. Katakni bosing — Umida sababini tushuntiradi."],
      ["Xavfsiz yo'l", "«Yo'l» bo'limida qayerga borishingizni kiriting. Umida yoritilgan, odamli ko'chalar va ochiq «Call Umida» joyi orqali olib boradi."],
      ['Siz yolg\'iz emassiz', "«Kuzatib qo'y» vaqtida yetib bormasangiz yaqinlaringizga xabar beradi. Qizil SOS tugmasi 3 soniyada joylashuv bilan signal tayyorlaydi (MVPda — demo, yuborilmaydi). «Bu yerda qo'rqinchli» belgisi anonim."],
    ],
    eta: 'daq', walkTime: 'piyoda',
    tellBtn: "Nima bo'lganini yozing — SI belgi qo'yadi", chatPickHint: 'Xaritada hodisa joyini bosing',
  },
}
Object.assign(T.ru, X.ru); Object.assign(T.uz, X.uz)

// Узбекская кириллица → латиница (для названий станций и районов в режиме UZ)
const TR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh', ъ: "'", ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: "o'", қ: 'q', ғ: "g'", ҳ: 'h' }
export const translit = (s) => s.replace(/[\u0400-\u04FF]/g, (ch) => { const lo = ch.toLowerCase(), r = TR[lo] ?? ch; return ch === lo ? r : r.charAt(0).toUpperCase() + r.slice(1) })
// Русские названия → узбекские: словарь известных мест, порядок «Имя ko'chasi», без русских падежей
const UZ_DICT = [
  [/промзона/giu, 'Sanoat zonasi'], [/парк Бобура/giu, "Bobur bog'i"], [/японский сад/giu, "Yapon bog'i"],
  [/гаражный массив/giu, 'Garaj massivi'], [/набережная Анхора/giu, 'Anhor sohili'], [/экопарк/giu, 'Ekopark'],
  [/миллий бог/giu, "Milliy bog'"], [/мустакиллик/giu, 'Mustaqillik'], [/буюк ипак йули/giu, "Buyuk Ipak Yo'li"],
  [/гафур гулом/giu, "G'afur G'ulom"], [/мирзо[ -]улугбека?/giu, "Mirzo Ulug'bek"], [/ходжент(?:ская|ский)?/giu, "Xo'jand"],
  [/каракамыш/giu, 'Qoraqamish'], [/чиланзар/giu, 'Chilonzor'], [/юнусабад/giu, 'Yunusobod'], [/яккасарай/giu, 'Yakkasaroy'],
  [/шайхантахур/giu, 'Shayxontohur'], [/алмазар/giu, 'Olmazor'], [/яшнабад/giu, 'Yashnobod'], [/чорсу/giu, 'Chorsu'],
  [/малая кольцевая дорога/giu, "Kichik halqa yo'li"], [/большая кольцевая дорога/giu, "Katta halqa yo'li"],
  [/шарафа рашидова/giu, 'Sharof Rashidov'], [/амира темура/giu, 'Amir Temur'], [/дублёр/giu, 'dubler'], [/(?<![\p{L}])йули(?![\p{L}])/giu, "yo'li"],
  // улицы и имена, где простая транслитерация даёт русский падеж или искажает узбекское написание
  [/(?<!\p{L})(?:амира т[еи]мура)(?!\p{L})/giu, "Amir Temur"], [/(?<!\p{L})(?:абдулл[аы] кадыри|абдулла кодирий)(?!\p{L})/giu, "Abdulla Qodiriy"], [/(?<!\p{L})(?:ахмада дониша)(?!\p{L})/giu, "Ahmad Donish"],
  [/(?<!\p{L})(?:чапаната)(?!\p{L})/giu, "Cho'ponota"], [/(?<!\p{L})(?:кукча)(?!\p{L})/giu, "Ko'kcha"], [/(?<!\p{L})(?:самарканд)(?!\p{L})/giu, "Samarqand"],
  [/(?<!\p{L})(?:дарваза)(?!\p{L})/giu, "Darvoza"], [/(?<!\p{L})(?:бабура)(?!\p{L})/giu, "Bobur"], [/(?<!\p{L})(?:махзуна)(?!\p{L})/giu, "Mahzuna"],
  [/(?<!\p{L})(?:тараса шевченко)(?!\p{L})/giu, "Taras Shevchenko"], [/(?<!\p{L})(?:ислама каримова)(?!\p{L})/giu, "Islom Karimov"], [/(?<!\p{L})(?:мирабадская|мирабад)(?!\p{L})/giu, "Mirobod"],
  [/(?<!\p{L})(?:абу сулеймана банокатий)(?!\p{L})/giu, "Abu Sulaymon Banokatiy"], [/(?<!\p{L})(?:садыка азимова)(?!\p{L})/giu, "Sodiq Azimov"], [/(?<!\p{L})(?:мухтара ашрафи)(?!\p{L})/giu, "Muxtor Ashrafiy"],
  [/(?<!\p{L})(?:фергана)(?!\p{L})/giu, "Farg'ona"], [/(?<!\p{L})(?:мирз[оа] галиба)(?!\p{L})/giu, "Mirzo G'olib"], [/(?<!\p{L})(?:мухаммада юсуфа)(?!\p{L})/giu, "Muhammad Yusuf"],
  [/(?<!\p{L})(?:абдуллы каххара)(?!\p{L})/giu, "Abdulla Qahhor"], [/(?<!\p{L})(?:абая)(?!\p{L})/giu, "Abay"], [/(?<!\p{L})(?:шаахмеда шамахмудова)(?!\p{L})/giu, "Shoahmad Shomahmudov"],
  [/(?<!\p{L})(?:алишера? навои)(?!\p{L})/giu, "Alisher Navoiy"], [/(?<!\p{L})(?:навои)(?!\p{L})/giu, "Navoiy"], [/(?<!\p{L})(?:баховуддина накшбанди)(?!\p{L})/giu, "Bahouddin Naqshband"],
  [/(?<!\p{L})(?:неъмата)(?!\p{L})/giu, "Ne'mat"], [/(?<!\p{L})(?:юсуфа хос ходжиба)(?!\p{L})/giu, "Yusuf Xos Hojib"], [/(?<!\p{L})(?:рахмата файзи)(?!\p{L})/giu, "Rahmat Fayziy"],
  [/(?<!\p{L})(?:акмаля пулата)(?!\p{L})/giu, "Akmal Po'lat"], [/(?<!\p{L})(?:кары ниязова)(?!\p{L})/giu, "Qori Niyoziy"], [/(?<!\p{L})(?:улугбека)(?!\p{L})/giu, "Ulug'bek"],
  [/(?<!\p{L})(?:фурката?)(?!\p{L})/giu, "Furqat"], [/(?<!\p{L})(?:ташкентская кольцевая автомобильная дорога)(?!\p{L})/giu, "Toshkent halqa avtomobil yo'li"], [/(?<!\p{L})(?:обводная)(?!\p{L})/giu, "aylanma"],
  [/(?<!\p{L})(?:аллея парадов)(?!\p{L})/giu, "Paradlar xiyoboni"], [/(?<!\p{L})(?:акдарья)(?!\p{L})/giu, "Oqdaryo"], [/(?<!\p{L})(?:актепа)(?!\p{L})/giu, "Oqtepa"],
  [/(?<!\p{L})(?:алтынтепа)(?!\p{L})/giu, "Oltintepa"], [/(?<!\p{L})(?:кызыл)(?!\p{L})/giu, "Qizil"], [/(?<!\p{L})(?:туркестанская)(?!\p{L})/giu, "Turkiston"],
  [/(?<!\p{L})(?:бухара)(?!\p{L})/giu, "Buxoro"], [/(?<!\p{L})(?:локомотивная)(?!\p{L})/giu, "Lokomotiv"], [/(?<!\p{L})(?:муккарам тургунбаевой)(?!\p{L})/giu, "Mukarrama Turg'unboyeva"],
  [/(?<!\p{L})(?:сарыкульская)(?!\p{L})/giu, "Sariko'l"], [/(?<!\p{L})(?:аккурганская)(?!\p{L})/giu, "Oqqo'rg'on"], [/(?<!\p{L})(?:галаба)(?!\p{L})/giu, "G'alaba"],
  [/(?<!\p{L})(?:богкуча)(?!\p{L})/giu, "Bog'ko'cha"], [/(?<!\p{L})(?:ташкуча)(?!\p{L})/giu, "Toshko'cha"], [/(?<!\p{L})(?:усмана насыра)(?!\p{L})/giu, "Usmon Nosir"],
  [/(?<!\p{L})(?:абубакира шоший)(?!\p{L})/giu, "Abubakir Shoshiy"], [/(?<!\p{L})(?:гейдара алиева)(?!\p{L})/giu, "Haydar Aliyev"],
]
const UZ_TYPE = { улица: "ko'chasi", проспект: "shoh ko'chasi", переулок: "tor ko'chasi", проезд: "o'tish yo'li", тупик: "berk ko'chasi", площадь: 'maydoni', сквер: 'xiyoboni', массив: 'massivi', набережная: 'sohili' }
const TYPE_RE = /(?:(\d+)-(?:й|я|е|ый|ий|ая|ой)?\s*)?(?<![\p{L}])(улица|проспект|переулок|проезд|тупик|площадь|сквер|массив|набережная)(?![\p{L}])/iu
// «Уткира Хашимова» → «Уткир Хашимов»: имя и фамилия в родительном падеже
const nomin = (name) => {
  const w = name.split(/\s+/).filter(Boolean)
  const gen = (x) => /^\p{Lu}/u.test(x) && /[^аеёиоуыэюяaeiou]а$/iu.test(x)
  if (w.length >= 2 && w.slice(-2).every(gen)) return w.map((x) => (gen(x) ? x.slice(0, -1) : x)).join(' ')
  return w.map((x) => x.replace(/(ов|ев|ин)а$/u, '$1').replace(/(?<=\p{L}{3})(ская|ский|цкая|цкий)$/u, '')).join(' ')
}
export const uzName = (s) => {
  let x = String(s || '').replace(/[\u200b\u00ad]/g, '').replace(/\s+/g, ' ').trim()
  for (const [re, r] of UZ_DICT) x = x.replace(re, r)
  x = x.replace(/^(\d+)-(?:я|й|ая|ий)\s+(.+?)\s+(улица|проезд|тупик|переулок)$/iu, '$2 $1-й $3') // «2-я Паркентская улица»
  const types = []
  let m
  while ((m = x.match(TYPE_RE))) { types.push(`${m[1] ? m[1] + '-' : ''}${UZ_TYPE[m[2].toLowerCase()]}`); x = x.slice(0, m.index) + ' ' + x.slice(m.index + m[0].length) }
  if (types.length) {
    const rest = x.replace(/\s+/g, ' ').trim()
    const tail = rest.match(/\s*(\(.*\))$/), name = nomin(tail ? rest.slice(0, tail.index) : rest)
    x = `${name} ${types.join(' ')}${tail ? ' ' + tail[1] : ''}`.trim()
  } else x = x.replace(/(?<=\s|^)(\p{Lu}\p{L}+)\s+(\p{Lu}\p{L}+ова|\p{Lu}\p{L}+ева)$/u, (_, a, b) => nomin(a + ' ' + b))
  x = x.replace(/дж/giu, (c) => (c[0] === 'Д' ? 'J' : 'j'))
  return cap1(translit(x))
}
export const loc = (s, lang) => (lang === 'uz' ? uzName(s) : s)
export const streetName = (s, lang) => (lang === 'uz' ? uzName(s) : s)
const cap1 = (x) => x.charAt(0).toUpperCase() + x.slice(1)
