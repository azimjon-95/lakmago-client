/*
 * Buyurtma yuborilgach kuzatuv sahifasiga yumshoq o'tish + kuzatuv sahifasi (restoran kartasi, manzil oynasi). 2026-12-16
 * CLAUDE.md 1-qoida: KARTA to'lovida o'tish FAQAT server isPaid tasdiqlagach. node --test tests/orderRedirect.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const cart = src('src/pages/Cart/CartPage.jsx');
const track = src('src/pages/OrderTrack/OrderTrackPage.jsx');
const css = src('src/pages/OrderTrack/OrderTrack.css');

test('NAQD: buyurtma yaratilgach /order/track/:orderId ga o‘tiladi (orderId bo‘lmasa eski /orders)', () => {
  assert.match(cart, /goTrack\(created\?\.orderId, 'sent'\)/);
  assert.match(cart, /const goTrack = \(orderId, kind\) => \{\s*if \(!orderId\) \{ navigate\('\/orders'\); return; \}\s*setSent\(\{ to: `\/order\/track\/\$\{orderId\}`, kind \}\);/);
  const cashBlock = cart.slice(cart.indexOf("if (paymentMethod === 'cash') {\n          useCart.getState().clear();"));
  assert.ok(cashBlock.indexOf('useCart.getState().clear()') < cashBlock.indexOf("goTrack(created?.orderId"), 'savat tozalangach o‘tiladi');
});

test('KARTA: o‘tish faqat isPaid tasdiqlangach (paid bloki), to‘lov kutilayotgan holatda YO‘Q', () => {
  const paidIdx = cart.indexOf('if (paid) {');
  assert.ok(paidIdx > 0);
  const paidBlock = cart.slice(paidIdx, cart.indexOf('// Hali hech biri to‘lanmagan', paidIdx) > 0 ? cart.indexOf('// Hali hech biri to‘lanmagan', paidIdx) : paidIdx + 2500);
  assert.match(paidBlock, /clearPendingPayment\(\);/);
  assert.match(paidBlock, /await useOrders\.getState\(\)\.loadActive\(\);/);
  assert.match(paidBlock, /goTrack\(paid\.pending\.orderId, 'paid'\)/);
  assert.ok(paidBlock.indexOf('loadActive') < paidBlock.indexOf('goTrack('), 'serverdan haqiqiy holat olingach');
  assert.match(cart, /const paid = known\.find\(\(\{ order \}\) =>\s*order\.isPaid \|\|/);
  // karta yaratilgach (to'lov hali yo'q) — navigatsiya yo'q
  const cardIdx = cart.indexOf('setPayOrder({ orderId, amount: total });');
  assert.ok(cardIdx > 0);
  const cardBlock = cart.slice(cardIdx - 600, cardIdx + 900);
  assert.ok(!/goTrack\(|navigate\(/.test(cardBlock.replace(/NAVIGATE QILINMAYDI/g, '')), 'karta to‘lovi boshlanganda o‘tish yo‘q');
  // pendingPayment.js ga tegilmagan: CartPage importi va savePendingPayment chaqiruvi avvalgidek
  assert.match(cart, /import \{ savePendingPayment, getPendingPayments, clearPendingPayment \} from '@\/lib\/pendingPayment';/);
  assert.match(cart, /savePendingPayment\(orderId, paymentMethod\);/);
});

test('o‘tish oynasi: faqat 2 tur, portal, ~1 soniya, reduced-motion', () => {
  const o = src('src/pages/Cart/OrderSentOverlay.jsx');
  assert.match(o, /createPortal\(/);
  assert.match(o, /SENT_MS = 1050/);
  assert.match(o, /kind === 'paid' \? t\('orderPaidTitle'\) : t\('orderSentTitle'\)/);
  assert.match(src('src/pages/Cart/OrderSentOverlay.css'), /prefers-reduced-motion: reduce/);
});

test('kuzatuv: restoran kartasi menyuga o‘tkazadi, manzil chipi to‘liq manzil oynasini ochadi', () => {
  assert.match(track, /navigate\(`\/restaurant\/\$\{rest\.id\}`\)/);
  assert.match(track, /className="ot-rest" onClick=/);
  assert.match(track, /onCityClick=\{\(\) => \{ haptic\(\); setAddrOpen\(\(v\) => !v\); \}\}/);
  assert.match(track, /function AddressPopover/);
  assert.match(src('src/pages/OrderTrack/TrackMap.jsx'), /<button type="button" className="tm-city"[^>]*onClick=\{onCityClick \|\| undefined\}/);
});

test('kirish animatsiyasi transform ishlatmaydi (xarita o‘lchovi buzilmasin)', () => {
  const m = css.match(/\.ot \{ animation: ot-enter[^}]*\}/);
  assert.ok(m);
  assert.match(css, /@keyframes ot-enter \{ from \{ opacity: 0; \} \}/);
  assert.match(css, /@keyframes ot-sheet-in \{ from \{ opacity: 0; \} \}/);
});

test('yangi i18n kalitlari uch tilda, tillar muvozanatda', async () => {
  const { translations: tr } = await import('../src/i18n/translations.js');
  for (const k of ['orderSentTitle', 'orderPaidTitle', 'orderSentSub']) for (const l of ['uz', 'uzc', 'ru']) assert.ok(tr[l][k], `${l}.${k}`);
  assert.equal(Object.keys(tr.uz).length, Object.keys(tr.uzc).length);
  assert.equal(Object.keys(tr.uz).length, Object.keys(tr.ru).length);
});
