// Узбекские названия улиц
import test from 'node:test'
import assert from 'node:assert/strict'
import { uzName } from '../src/i18n.js'

test('узбекские названия без русских падежей', () => {
  const cases = {
    'улица Бабура': "Bobur ko'chasi", 'Кукча Дарваза улица': "Ko'kcha Darvoza ko'chasi", 'проспект Мирзо Улугбека': "Mirzo Ulug'bek shoh ko'chasi",
    'Проспект Алишера Навои': "Alisher Navoiy shoh ko'chasi", 'Абдулла Кадыри улица': "Abdulla Qodiriy ko'chasi", '2-я Паркентская улица': "Parkent 2-ko'chasi",
    'Мирза Галиба 1-й проезд': "Mirzo G'olib 1-o'tish yo'li", 'Шота Руставели улица': "Shota Rustaveli ko'chasi", 'Чиланзар': 'Chilonzor',
  }
  for (const [ru, uz] of Object.entries(cases)) assert.equal(uzName(ru), uz)
})
