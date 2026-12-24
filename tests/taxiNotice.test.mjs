/* «Taksida yetkaziladi» belgisi — node --test tests/taxiNotice.test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const rd = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');

test('savat va restoran ma‘lumotida ko‘rsatiladi (restoran sahifasida chiqmaydi) (server viaTaxi belgisi bo‘yicha)', () => {
  const cart = rd('pages/Cart/CartPage.jsx');
  assert.ok(/g\.quote \? g\.quote\.viaTaxi === true : g\.restaurant\?\.viaTaxi === true/.test(cart), 'quote ustun, kelguncha katalog belgisi');
  assert.ok(/!isPickup && taxiRests\.length > 0 && \(\s*<TaxiNotice/.test(cart), 'olib ketishda ko‘rsatilmaydi');
  assert.ok(!rd('pages/Restaurant/RestaurantPage.jsx').includes('TaxiNotice'), 'restoran sahifasida yozuv yo‘q');
  assert.ok(/r\.viaTaxi && \(\s*<div className="rinfo-taxi">/.test(rd('components/RestaurantInfoSheet.jsx')));
});

test('matnlar uch tilda va kalit soni teng', async () => {
  const { translations } = await import('../src/i18n/translations.js');
  for (const k of ['taxiDeliveryNote', 'taxiCartNote', 'taxiCartNoteNamed', 'taxiUntil']) {
    for (const l of ['uz', 'uzc', 'ru']) assert.ok(translations[l][k], `${l}.${k}`);
  }
  assert.ok(translations.uz.taxiCartNoteNamed.includes('{names}') && translations.ru.taxiUntil.includes('{time}'));
  assert.equal(Object.keys(translations.uz).length, Object.keys(translations.uzc).length);
  assert.equal(Object.keys(translations.uz).length, Object.keys(translations.ru).length);
});

test('to‘lov kodiga tegilmagan: pendingPayment/openPaymentUrl o‘zgarishsiz, savat tozalash qoidasi saqlangan', () => {
  assert.ok(!/taxi/i.test(rd('lib/pendingPayment.js')));
  assert.ok(!/taxi/i.test(rd('pages/Cart/CartPage.jsx').split('function openPaymentUrl')[1]?.split('\n}\n')[0] || ''));
});
