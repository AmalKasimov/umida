// Запись демо-ролика Umida: сценарий по сегментам озвучки, субтитры, курсор и титры внутри страницы
const { chromium } = require('playwright')
const fs = require('fs')
const VDIR = process.env.VDIR || '/private/tmp/claude-501/s/373842841544/scratchpad/video'
const URL = process.argv[2] || 'http://127.0.0.1:8765/umida/'
const segs = JSON.parse(fs.readFileSync(VDIR + '/segments.json'))
const S = Object.fromEntries(segs.map((s) => [s.id, s]))
const W = 1600, H = 900
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const OVERLAY = `
(() => {
  const css = document.createElement('style'); css.textContent = \`
  #dcur{position:fixed;z-index:99999;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;background:rgba(27,24,48,.85);border:3px solid #fff;box-shadow:0 2px 10px rgba(0,0,0,.35);pointer-events:none;transition:left .55s cubic-bezier(.3,.7,.3,1),top .55s cubic-bezier(.3,.7,.3,1);left:-60px;top:-60px}
  #dcur.click::after{content:"";position:absolute;inset:-14px;border-radius:50%;border:3px solid #7e5cf0;animation:dr .5s ease-out forwards}
  @keyframes dr{from{transform:scale(.4);opacity:1}to{transform:scale(1.4);opacity:0}}
  #dcap{position:fixed;z-index:99998;left:50%;bottom:30px;transform:translateX(-50%);max-width:1100px;background:rgba(20,16,44,.88);color:#fff;font:600 26px/1.35 Inter,system-ui,sans-serif;padding:12px 24px;border-radius:14px;text-align:center;opacity:0;transition:opacity .3s}
  #dcap.on{opacity:1}
  .toast{bottom:130px!important}
  #dov{position:fixed;inset:0;z-index:99997;background:linear-gradient(135deg,#3b2597,#5b3cc4 55%,#7e5cf0);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;font-family:Inter,system-ui,sans-serif;transition:opacity .6s;text-align:center;padding:40px}
  #dov.off{opacity:0;pointer-events:none}
  #dov .logo{width:110px;height:110px;border-radius:30px;background:rgba(255,255,255,.14);display:grid;place-items:center}
  #dov h1{font-size:84px;margin:0;letter-spacing:-2px}
  #dov p{font-size:30px;margin:0;opacity:.95;max-width:1100px;line-height:1.35}
  #dov small{font-size:22px;opacity:.8}
  #dov .url{font-size:30px;font-weight:700;background:rgba(255,255,255,.16);padding:10px 22px;border-radius:12px}\`
  document.head.appendChild(css)
  const mk = (id) => { const d = document.createElement('div'); d.id = id; document.body.appendChild(d); return d }
  mk('dcur'); mk('dcap'); const ov = mk('dov')
  ov.innerHTML = '<div class="logo"><svg width="64" height="64" viewBox="0 0 24 24"><path d="M12 2l8 3v6c0 5-3.5 9.5-8 11-4.5-1.5-8-6-8-11V5z" fill="#fff"/></svg></div><h1>Umida</h1><p>Безопасный путь для женщин · ИИ-прогноз риска на улицах Ташкента</p><small>Хакатон «Jamoat xavfsizligi – 2026» · команда Vortex</small>'
})()`

;(async () => {
  const b = await chromium.launch()
  const ctx = await b.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: VDIR, size: { width: W, height: H } } })
  await ctx.addInitScript(() => { try { localStorage.setItem('umida-lang', 'ru'); localStorage.setItem('umida-onb', '1') } catch {} })
  const p = await ctx.newPage()
  const t0 = Date.now()
  await p.goto(URL)
  await p.evaluate(OVERLAY)
  await p.waitForSelector('.tabs', { timeout: 30000 })
  await p.waitForFunction(() => window.__umidaMap && window.__umidaMap.getSource('grid'))
  await p.locator('input[type=range]').fill('14')
  await sleep(2500) // тайлы под титульной карточкой

  const cap = (t) => p.evaluate((t) => { const c = document.getElementById('dcap'); c.textContent = t || ''; c.classList.toggle('on', !!t) }, t)
  const cursorTo = async (x, y) => { await p.evaluate(([x, y]) => { const c = document.getElementById('dcur'); c.style.left = x + 'px'; c.style.top = y + 'px' }, [x, y]); await sleep(600) }
  const clickAt = async (x, y) => {
    await cursorTo(x, y)
    await p.evaluate(() => { const c = document.getElementById('dcur'); c.classList.remove('click'); void c.offsetWidth; c.classList.add('click') })
    await p.mouse.click(x, y); await sleep(250)
  }
  const clickEl = async (loc) => { const bb = await loc.boundingBox(); await clickAt(bb.x + bb.width / 2, bb.y + bb.height / 2) }
  const btn = (t) => p.getByRole('button', { name: t }).first()
  const geo = (lat, lng) => p.evaluate(([lat, lng]) => { const m = window.__umidaMap, pt = m.project([lng, lat]), r = m.getContainer().getBoundingClientRect(); return [r.left + pt.x, r.top + pt.y] }, [lat, lng])

  const timeline = []
  const seg = async (id, fn, extra = +(process.env.GAP || 500)) => {
    const start = (Date.now() - t0) / 1000
    timeline.push({ id, start })
    await Promise.all([fn(), sleep(S[id].dur * 1000 + extra)])
  }

  // 1. Титул
  await seg('intro', async () => {}, 700)
  await p.evaluate(() => document.getElementById('dov').classList.add('off'))
  await sleep(400)

  // 2. Карта и часы
  await seg('map', async () => {
    await cap(S.map.cap)
    const r = await p.locator('input[type=range]').boundingBox()
    for (let h = 15; h <= 22; h++) {
      const x = r.x + (r.width * h) / 23
      await cursorTo(x, r.y + r.height / 2)
      await p.locator('input[type=range]').fill(String(h))
    }
  })

  // 3. Объяснение ячейки
  await seg('explain', async () => {
    await cap(S.explain.cap)
    const [x, y] = await geo(41.3055, 69.2405) // Миллий бог — высокий риск ночью
    await clickAt(x, y)
  })

  // 4. Анонимная отметка
  await seg('mark', async () => {
    await cap(S.mark.cap)
    await clickEl(btn('Здесь страшно'))
    const [x, y] = await geo(41.2985, 69.2555)
    await clickAt(x, y)
    await sleep(500)
    await clickEl(p.locator('.cats button').first())
  })

  // 5. Безопасный маршрут
  await seg('route', async () => {
    await cap(S.route.cap)
    await clickEl(btn('Маршрут'))
    await clickEl(btn('Ойбек'))
    await sleep(2200)
    await cursorTo(260, 700)
    await p.locator('.tabbody').evaluate((e) => e.scrollTo({ top: 330, behavior: 'smooth' }))
  }, 900)

  // 6. Навигация + внешние карты
  await seg('nav', async () => {
    await cap(S.nav.cap)
    await p.locator('.tabbody').evaluate((e) => e.scrollTo({ top: 0, behavior: 'smooth' }))
    await sleep(300)
    await clickEl(btn(/Начать навигацию/))
    await sleep(2600)
    await p.locator('.card.ext').evaluate((e) => e.scrollIntoView({ behavior: 'smooth', block: 'center' }))
    await sleep(700)
    const y = p.locator('.card.ext a').first(); const bb = await y.boundingBox(); await cursorTo(bb.x + bb.width / 2, bb.y + bb.height / 2)
  }, 200)

  // 7. «Проводи меня» и SOS
  await seg('safe', async () => {
    await cap(S.safe.cap)
    await clickEl(p.locator('nav.tabs button', { hasText: 'Защита' }))
    await sleep(500)
    await clickEl(p.locator('.fab'))
  }, 200)

  // 7. Панель ОВД
  await seg('police', async () => {
    await cap(S.police.cap)
    const close = p.locator('.modal').getByRole('button', { name: 'Закрыть' }); if (await close.count()) await clickEl(close)
    const end = p.locator('.navbar').getByRole('button', { name: 'Завершить' }); if (await end.count()) await clickEl(end)
    await clickEl(p.locator('nav.tabs button', { hasText: 'Панель ОВД' }))
    await p.evaluate(() => window.__umidaMap.flyTo({ center: [69.27, 41.305], zoom: 12.4, duration: 900 }))
    await sleep(700)
    await cursorTo(330, 330)
  }, 900)

  // 8. Финал
  await cap('')
  await p.evaluate(() => {
    const ov = document.getElementById('dov')
    ov.innerHTML = '<div class="logo"><svg width="64" height="64" viewBox="0 0 24 24"><path d="M12 2l8 3v6c0 5-3.5 9.5-8 11-4.5-1.5-8-6-8-11V5z" fill="#fff"/></svg></div><h1>Umida</h1><p>Без распознавания лиц и персональных данных.<br>Безопасный путь домой.</p><div class="url">amalkasimov.github.io/umida</div><small>MVP на демонстрационных (синтетических) данных</small>'
    ov.classList.remove('off')
    document.getElementById('dcur').style.display = 'none'
  })
  await sleep(500)
  await seg('outro', async () => {}, 1800)

  const total = (Date.now() - t0) / 1000
  const vpath = await p.video().path()
  await ctx.close(); await b.close()
  fs.writeFileSync(VDIR + '/timeline.json', JSON.stringify({ total, video: vpath, timeline }, null, 1))
  console.log('total', total.toFixed(1), 's', vpath)
})()
