/* Yaqin manzil minimalkasi (mijoz tomoni). node --test tests/nearMinOrder.test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkMinOrder, minOrderRestaurant } from '../src/lib/pricing.js';

const R = { id: 'r1', name: 'TOTLI', minOrderAmount: 50000 };

test('server quote minimalkasi ustun: 1 km ichida 20 000, 25 000 lik buyurtma o‘tadi', () => {
  const q = { minOrderAmount: 20000, nearMinOrder: { radiusKm: 1, minOrderAmount: 20000, baseMinOrderAmount: 50000 } };
  assert.equal(checkMinOrder(25000, minOrderRestaurant(R, q), false).ok, true);
  assert.deepEqual(checkMinOrder(15000, minOrderRestaurant(R, q), false), { ok: false, missing: 5000, min: 20000 });
  assert.equal(R.minOrderAmount, 50000, 'restoran obyekti o‘zgarmaydi');
});

test('quote yo‘q / eski server (minOrderAmount yo‘q) — restoranning o‘z minimalkasi', () => {
  assert.equal(checkMinOrder(25000, minOrderRestaurant(R, null), false).ok, false);
  assert.equal(checkMinOrder(25000, minOrderRestaurant(R, { deliveryPrice: 9000 }), false).missing, 25000);
  assert.equal(checkMinOrder(25000, minOrderRestaurant(R, { minOrderAmount: 'x' }), false).min, 50000);
});

test('CartPage: quote kelguncha ogohlantirish chiqmaydi, tugma o‘chiq; yashil eslatma faqat foyda berganda', () => {
  const s = readFileSync(new URL('../src/pages/Cart/CartPage.jsx', import.meta.url), 'utf8');
  assert.match(s, /const minPending = !isPickup && !q && quoteLoading && Boolean\(rest\.nearMinOrder\);/);
  assert.match(s, /minCheck: minPending \? \{ ok: true, missing: 0, min: 0 \} : checkMinOrder\(sub, minOrderRestaurant\(rest, q\), isPickup\)/);
  assert.match(s, /&& outOfRange\.length === 0 && !perRestaurant\.some\(\(r\) => r\.minPending\),/);
  assert.match(s, /\[groups, isPickup, timingMode, quotes, freshRest, quoteLoading\]/);
  assert.match(s, /nearMin: nearMin && sub < \(Number\(nearMin\.baseMinOrderAmount\) \|\| 0\) \? nearMin : null/);
  assert.match(s, /t\('nearMinApplied'\)/);
});

test('restoran ma‘lumoti oynasi va i18n (3 til muvozanatda)', async () => {
  assert.match(readFileSync(new URL('../src/components/RestaurantInfoSheet.jsx', import.meta.url), 'utf8'), /r\.nearMinOrder && r\.nearMinOrder\.minOrderAmount < r\.minOrderAmount/);
  const { translations: tr } = await import('../src/i18n/translations.js');
  for (const l of ['uz', 'uzc', 'ru']) for (const k of ['nearMinLabel', 'nearMinApplied']) assert.ok(tr[l][k]?.includes('{km}'), `${l}.${k}`);
  assert.equal(Object.keys(tr.uz).length, Object.keys(tr.uzc).length);
  assert.equal(Object.keys(tr.uz).length, Object.keys(tr.ru).length);
});
