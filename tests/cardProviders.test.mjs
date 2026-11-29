/* Karta tŏlovi: yoqilgan, faqat Click kŏrsatiladi (src/config/features.js). npm run test:card */
import test from 'node:test';
import assert from 'node:assert/strict';
import { CARD_PAYMENT_ENABLED, CARD_PROVIDERS_ALLOWED, filterCardProviders } from '../src/config/features.js';

test('karta orqali tŏlov YOQILGAN va faqat Click ruxsat etilgan', () => {
  assert.equal(CARD_PAYMENT_ENABLED, true);
  assert.deepEqual(CARD_PROVIDERS_ALLOWED, ['click']);
});

test('server hamma provayderni qaytarsa ham mijozga FAQAT Click çiqadi (Paynet/Payme yaşirin)', () => {
  const server = [{ name: 'click', supportsSplit: true }, { name: 'paynet', supportsSplit: false }, { name: 'payme' }];
  assert.deepEqual(filterCardProviders(server), [{ name: 'click', supportsSplit: true }]);
  assert.deepEqual(filterCardProviders([{ name: 'paynet' }, { name: 'payme' }]), [], 'Click sozlanmagan bŏlsa — karta tugmasi çiqmaydi');
  assert.deepEqual(filterCardProviders([{ name: 'CLICK' }]).length, 1, 'registrga e\'tibor bermaydi');
});

test('notŏğri javob xavfsiz: bŏş rŏyxat', () => {
  for (const bad of [undefined, null, {}, 'click', 42]) assert.deepEqual(filterCardProviders(bad), []);
  assert.deepEqual(filterCardProviders([null, {}, { name: null }]), []);
});

test('savat şu filtrdan foydalanadi va demo hisob kartadan çetlatilgan', async () => {
  const { readFileSync } = await import('node:fs');
  const cart = readFileSync(new URL('../src/pages/Cart/CartPage.jsx', import.meta.url), 'utf8');
  assert.ok(cart.includes('filterCardProviders(st?.available)'));
});
