/*
 * Bonus & Rewards (mijoz): faqat kod va bonus summasi yuboriladi (chegirma summasi EMAS), admin yoqmaguncha
 * ko'rinmaydi, xato kodlari 3 tilda, savat/to'lov qoidalari o'zgarmagan.  node --test tests/bonusRewards.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('buyurtma so\'rovida faqat promoCode — chegirma summasi yuborilmaydi', () => {
  const s = read('src/store/orders.js');
  assert.match(s, /promoCode: String\(opts\.promoCode\)/);
  assert.doesNotMatch(s, /promoDiscount|discountAmount/);
});

test('admin yoqmaguncha blok chizilmaydi', () => {
  const s = read('src/pages/Cart/CheckoutRewards.jsx');
  assert.match(s, /if \(!cfg \|\| \(!cfg\.promoEnabled && !cfg\.walletEnabled\)\) return null;/);
});

test('promokod xatolari 3 tilda va kalitlar soni teng', async () => {
  const { translations } = await import('../src/i18n/translations.js');
  const n = (l) => Object.keys(translations[l]).length;
  assert.equal(n('uz'), n('uzc')); assert.equal(n('uz'), n('ru'));
  for (const k of ['promoErrNotFound', 'promoErrUsed', 'promoErrExpired', 'promoErrPaused', 'promoErrMinAmount', 'bonusHistory', 'promoDiscountLabel']) {
    for (const l of ['uz', 'uzc', 'ru']) assert.ok(translations[l][k], `${l}.${k}`);
  }
});

test('karta to\'lovida savat saqlanadi, pendingPayment o\'zgarmagan (CLAUDE.md 1/3)', () => {
  const s = read('src/pages/Cart/CartPage.jsx');
  assert.match(s, /savePendingPayment/);
  assert.match(s, /setReward\(\{ promo: null, bonus: 0 \}\)/);
});
