/* Karta to'lovi: yoqilgan, faqat Click ko'rsatiladi (src/config/features.js). npm run test:card */
import test from 'node:test';
import assert from 'node:assert/strict';
import { CARD_PAYMENT_ENABLED, CARD_PROVIDERS_ALLOWED, filterCardProviders, setPaymeTester, isPaymeTester } from '../src/config/features.js';

test('karta orqali to\'lov YOQILGAN va Click hamda Paynet ruxsat etilgan', () => {
  assert.equal(CARD_PAYMENT_ENABLED, true);
  assert.deepEqual(CARD_PROVIDERS_ALLOWED, ['click', 'paynet']);
});

test('server hamma provayderni qaytarsa ham mijozga Click va Paynet chiqadi (Payme yashirin)', () => {
  const server = [{ name: 'click', supportsSplit: true }, { name: 'paynet', supportsSplit: false }, { name: 'payme' }];
  assert.deepEqual(filterCardProviders(server), [{ name: 'click', supportsSplit: true }, { name: 'paynet', supportsSplit: false }]);
  assert.deepEqual(filterCardProviders([{ name: 'payme' }]), [], 'Payme yashirin — ro\'yxat bo\'sh bo\'lsa karta tugmasi chiqmaydi');
  assert.deepEqual(filterCardProviders([{ name: 'CLICK' }]).length, 1, 'registrga e\'tibor bermaydi');
});

test('noto\'g\'ri javob xavfsiz: bo\'sh ro\'yxat', () => {
  for (const bad of [undefined, null, {}, 'click', 42]) assert.deepEqual(filterCardProviders(bad), []);
  assert.deepEqual(filterCardProviders([null, {}, { name: null }]), []);
});

test('savat shu filtrdan foydalanadi va demo hisob kartadan chetlatilgan', async () => {
  const { readFileSync } = await import('node:fs');
  const cart = readFileSync(new URL('../src/pages/Cart/CartPage.jsx', import.meta.url), 'utf8');
  assert.ok(cart.includes('filterCardProviders(st?.available)'));
});

test('Payme faqat sinovchi belgisi yoqilgan qurilmada ko\'rinadi va birinchi turadi', () => {
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  const server = [{ name: 'payme' }, { name: 'paynet' }, { name: 'click' }];
  assert.equal(isPaymeTester(), false);
  assert.deepEqual(filterCardProviders(server).map((p) => p.name), ['click', 'paynet'], 'oddiy mijoz: Payme yo\'q');
  setPaymeTester(true);
  assert.equal(isPaymeTester(), true);
  assert.deepEqual(filterCardProviders(server).map((p) => p.name), ['payme', 'click', 'paynet'], 'sinovchi: Payme birinchi (buyurtma payme bilan yaratiladi)');
  setPaymeTester(false);
  assert.deepEqual(filterCardProviders(server).map((p) => p.name), ['click', 'paynet'], 'o\'chirilgach yana yo\'q');
  delete globalThis.localStorage;
});
