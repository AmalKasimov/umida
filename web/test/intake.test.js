// Разбор сообщений ИИ-чата на реальных данных приложения: node --test
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseMessage, findTime, findType } from '../src/intake.js'

const json = (n) => JSON.parse(readFileSync(new URL(`../public/data/${n}.json`, import.meta.url)))
const places = json('places'), s = json('streets')
// средняя точка улицы здесь не важна — проверяем только, какое название найдено
const G = { names: s.names, namePt: s.names.map(() => ({ lat: 41.3, lng: 69.2 })) }
const parse = (t, prev, nowH = 15) => parseMessage(t, { D: { places }, G, nowH }, prev)
const ids = (t) => findType(t).map((x) => x.id)

test('число после «в» — не всегда время', () => {
  for (const t of ['На Чиланзаре в 45 квартале не горят фонари', 'в 30 метрах от метро Чорсу темно', 'в 5 минутах от метро темно', 'в 7 квартале темно', 'в 9-м доме темно', '7-kvartalda qorong\'i'])
    assert.equal(findTime(t, 15).now, true, t)
})

test('час всегда 0–23', () => {
  for (let n = 0; n < 100; n++) for (const t of [`в ${n} темно`, `в ${n} вечера`, `в ${n} часа ночи`, `soat ${n} da tunda`, `вчера вечером в ${n}`]) {
    const { h } = findTime(t, 15)
    assert.ok(Number.isInteger(h) && h >= 0 && h < 24, `${t} → ${h}`)
  }
})

test('утро, день, вечер, ночь', () => {
  const cases = { 'в 2 часа ночи': 2, 'в 1 ночи': 1, 'в 11 ночи': 23, 'в 12 ночи': 0, 'Soat 2 da tunda': 2, 'в 3 часа дня': 15, 'в 10 вечера': 22, 'в 8 утра': 8, 'в 22:30': 22, 'в 23.15': 23, 'kecha soat 22:00 da': 22, 'kechqurun soat 9 da': 21, 'вчера в 23 ночью': 23, 'в 10 меня трогал мужчина': 10, 'в 21 мужчина шёл за мной': 21, 'вчера в 22 и сегодня': 22 }
  for (const [t, h] of Object.entries(cases)) assert.equal(findTime(t, 23).h, h, t)
})

test('день происшествия', () => {
  assert.equal(findTime('В 10 вечера на улице Шота Руставели', 15).day, -1)
  assert.equal(findTime('сегодня в 10 вечера', 23).day, 0)
  assert.equal(findTime('два дня назад', 15).day, -2)
  assert.equal(findTime('3 дня назад вечером', 15).day, -3)
  assert.equal(findTime('вчера вечером', 15).day, -1)
})

test('прямая угроза распознаётся и вызывает подсказку SOS / 102', () => {
  for (const t of ['Меня изнасиловали', 'Муж бьёт меня дома', 'меня бьют', 'Какой-то парень преследует меня', 'сейчас меня преследует мужчина', 'он трогает меня сейчас', 'мужчина идёт следом', 'Мне страшно', "Men qo'rqyapman", 'Водитель такси не выпускает меня из машины', 'Помогите'])
    assert.equal(parse(t).urgent, true, t)
  for (const t of ['Вчера вечером у метро Ойбек за мной шёл мужчина', 'На Бродвее темно, фонари не горят'])
    assert.equal(parse(t).urgent, false, t)
})

test('тип происшествия', () => {
  assert.deepEqual(ids('Kecha kechqurun Oybek metrosi yonida ortimdan bir erkak yurdi'), ['follow'])
  assert.deepEqual(ids('bir erkak menga yopishdi'), ['harass'])
  assert.deepEqual(ids('u meni urdi'), ['attack'])
  assert.deepEqual(ids('Меня преследуют'), ['follow'])
  assert.deepEqual(ids('никто не приставал, всё хорошо'), [])
})

test('места не путаются', () => {
  const place = (t) => parse(t).place?.label ?? null
  assert.equal(place('Вчера вечером у метро Ойбек за мной шёл мужчина'), 'Ойбек')
  assert.equal(place('На Чиланзаре темно'), 'Чиланзар')
  assert.equal(place('Hozir Chilonzor metrosi yonida bir guruh yigitlar gap otishyapti'), 'Чиланзар')
  assert.equal(place('Tashkent City yonida'), 'Ташкент Сити')
  assert.equal(place('у метро Ташкент'), 'Ташкент')
  assert.equal(place('возле Космонавтов'), 'Космонавтлар')
  assert.notEqual(place('на Юнусабаде темно'), 'Юнус Ражабий')
  assert.equal(place('У ЦУМа было темно'), null)
  for (const t of ['Salom', 'Rahmat', 'Assalomu alaykum', 'Привет', 'asdf']) assert.equal(place(t), null, t)
})

test('примеры с кнопок чата понимаются полностью', () => {
  const src = readFileSync(new URL('../src/ReportChat.jsx', import.meta.url), 'utf8')
  const ex = [...src.matchAll(/examples: \[(.*)\],/g)].flatMap((m) => Function(`return [${m[1]}]`)())
  assert.equal(ex.length, 6)
  for (const t of ex) { const p = parse(t); assert.ok(p.place && p.type, t) }
})
