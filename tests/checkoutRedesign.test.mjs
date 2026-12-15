/* Checkout redesign (2026-12): faqat ko'rinish — mantiq va i18n muvozanati. node --test tests/checkoutRedesign.test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const cart = src('src/pages/Cart/CartPage.jsx');
const rewards = src('src/pages/Cart/CheckoutRewards.jsx');

test('to‘lov tugmasi: mantiq o‘zgarmagan (handler va disabled sharti), tuzilma: son · yozuv · summa · arrow', () => {
  assert.match(cart, /onClick=\{handlePlaceOrder\}/);
  assert.match(cart, /disabled=\{paying \|\| !pricing\.canOrder \|\| pendingCheck\?\.unpaid\}/);
  for (const c of ['cart-paybtn__count', 'cart-paybtn__label', 'cart-paybtn__sum', 'cart-paybtn__go']) assert.ok(cart.includes(c), c);
});

test('promokod mantiqi o‘zgarmagan: checkPromo, ensureAuth, katta harf/belgilar filtri, server chegirmasi', () => {
  assert.match(rewards, /api\.checkPromo\(c, Math\.round\(foodTotal\)\)/);
  assert.match(rewards, /ensureAuth\?\.\(\)/);
  assert.match(rewards, /replace\(\/\[\^A-Z0-9-\]\/g, ''\)\.slice\(0, 40\)/);
  assert.match(rewards, /onChange\(\{ \.\.\.value, promo: \{ code: r\.code, discount: r\.discount \} \}\)/);
});

test('hisob-kitob formulasi tegilmagan', () => {
  assert.match(cart, /const total = Math\.max\(0, orderSum - promoApplied - bonusApplied\);/);
  assert.match(cart, /const promoApplied = reward\.promo \? Math\.min\(reward\.promo\.discount \|\| 0, rewardFood\) : 0;/);
});

test('yetkazish bloki: narx va vaqt, ikonkalar; bepul/olib ketish holatlari saqlangan', () => {
  assert.ok(cart.includes('cs2-info'));
  assert.match(cart, /deliveryPriceLabel/);
  assert.match(cart, /deliveryTimeLabel/);
  assert.match(cart, /youWillPickup/);
});

test('yangi i18n kalitlari uch tilda ham bor va tillar muvozanatda', async () => {
  const { translations: tr } = await import('../src/i18n/translations.js');
  for (const k of ['promoSubtitle', 'promoSavedLabel', 'deliveryPriceLabel']) for (const l of ['uz', 'uzc', 'ru']) assert.ok(tr[l][k], `${l}.${k}`);
  assert.equal(Object.keys(tr.uz).length, Object.keys(tr.uzc).length);
  assert.equal(Object.keys(tr.uz).length, Object.keys(tr.ru).length);
});

test('CLAUDE.md: to‘lov fayllari va pendingPayment tegilmagan (bu fayl faqat ko‘rinish)', () => {
  assert.ok(!/pendingPayment/.test(src('src/pages/Cart/CheckoutRedesign.css')));
});
