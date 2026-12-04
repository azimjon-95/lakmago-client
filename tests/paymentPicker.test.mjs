/* Yagona to'lov oynasi (Click · Payme · Paynet) va yangi "To'lov usuli" bo'limi. npm run test:payment-picker */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { PAY_METHODS, buildPayOptions, firstReady, nothingPayable, displayAmount } from '../src/pages/Cart/paymentPicker.js';
import { filterCardProviders } from '../src/config/features.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const status = (opts) => Object.fromEntries(opts.map((o) => [o.name, o.status]));

test('oynada har doim 3 ta tizim, dizayn tartibida: Click, Payme, Paynet', () => {
  assert.deepEqual(PAY_METHODS, ['click', 'payme', 'paynet']);
  assert.deepEqual(buildPayOptions([], {}).map((o) => o.name), ['click', 'payme', 'paynet']);
});

test('server bermagan tizim → "tez orada" (tanlab bo\'lmaydi); berilgani havola kelguncha → loading', () => {
  const o = buildPayOptions(['click', 'paynet'], { click: { state: 'loading' } });
  assert.deepEqual(status(o), { click: 'loading', payme: 'soon', paynet: 'loading' });
  assert.equal(firstReady(o), null);
  assert.equal(nothingPayable(o), false, 'yuklanayotgan bor — hali xato emas');
});

test('Click havolasi kelsa tayyor va avtomatik tanlanadi; Paynet ko\'rsatmasi bilan tayyor', () => {
  const o = buildPayOptions(['click', 'paynet'], {
    click: { state: 'ready', data: { provider: 'click', url: 'https://my.click.uz/services/pay?x=1' } },
    paynet: { state: 'ready', data: { provider: 'paynet', instructions: true, orderId: 'a'.repeat(24), amount: 160000, url: 'https://app.paynet.uz/?m=55385' } },
  });
  assert.deepEqual(status(o), { click: 'ready', payme: 'soon', paynet: 'ready' });
  assert.equal(firstReady(o), 'click');
  assert.equal(displayAmount(o, 999), 160000, 'Paynet SERVER summasi ustun');
});

test('Paynet guruh buyurtmasini qo\'llamaydi → "group"; Click qoladi', () => {
  const o = buildPayOptions(['click', 'paynet'], {
    click: { state: 'ready', data: { url: 'https://my.click.uz/x' } },
    paynet: { state: 'error', code: 'PAYNET_GROUP_UNSUPPORTED', message: '409' },
  });
  assert.equal(status(o).paynet, 'group');
  assert.equal(firstReady(o), 'click');
});

test('yaroqsiz javob tayyor hisoblanmaydi (url yo\'q Click, raqamsiz Paynet)', () => {
  const o = buildPayOptions(['click', 'paynet'], {
    click: { state: 'ready', data: { provider: 'click' } },
    paynet: { state: 'ready', data: { provider: 'paynet', url: 'https://app.paynet.uz/?m=1' } },
  });
  assert.deepEqual(status(o), { click: 'error', payme: 'soon', paynet: 'error' });
  assert.equal(nothingPayable(o), true);
});

test('hammasi xato → nothingPayable (qayta urinish ko\'rsatiladi); summa savatdagidan', () => {
  const o = buildPayOptions(['click'], { click: { state: 'error', message: 'net' } });
  assert.equal(nothingPayable(o), true);
  assert.equal(displayAmount(o, 168250), 168250);
  assert.equal(displayAmount(o, null), null);
});

test('karta tizimlari tartibi: Click doim birinchi (buyurtma shu nom bilan yaratiladi)', () => {
  // Paynet vaqtincha ruxsat ro'yxatida yo'q; qayta yoqilganda tartib (Click birinchi) saqlanishi shart.
  assert.deepEqual(filterCardProviders([{ name: 'paynet' }, { name: 'click' }]).map((p) => p.name), ['click']);
  assert.deepEqual(filterCardProviders([{ name: 'paynet' }, { name: 'click' }], ['click', 'paynet']).map((p) => p.name), ['click', 'paynet']);
});

test('savat: yagona oyna ulangan, eski ikki oyna va buyurtmadan keyingi await yo\'q', () => {
  const cart = read('src/pages/Cart/CartPage.jsx');
  assert.ok(cart.includes('<PaymentPickerSheet'), 'yagona oyna');
  assert.ok(!cart.includes('PaymentRedirectSheet') && !cart.includes('PaynetInstructionSheet'), 'eski oynalar olib tashlangan');
  assert.ok(!/(^|[^`])await api\.getPaymentLink\(/m.test(cart), 'havola oynada oldindan olinadi (bosish ichida ochish uchun)');
  assert.ok(cart.includes('savePendingPayment(orderId, paymentMethod)'), 'kutilayotgan to\'lov avvalgidek yoziladi');
  assert.ok(cart.includes('openUrl={openPaymentUrl}'), 'ochish — mavjud openPaymentUrl orqali');
  assert.ok(cart.includes('if (paymentMethod === providers[0].name) return;'), 'karta tanlansa — doim birinchi tizim (eski saqlangan paynet qolib ketmaydi)');
  assert.ok(!/clearCart|clear\(\)/.test(read('src/pages/Cart/PaymentPickerSheet.jsx')), 'oyna savatni TOZALAMAYDI (3-qoida)');
});

test('to\'lov bo\'limi: logolar faqat ko\'rinish (alohida tugma emas), fayllar mavjud', () => {
  const parts = read('src/pages/Cart/CheckoutParts.jsx');
  const row = parts.slice(parts.indexOf('export function PayLogosRow'), parts.indexOf('export function SecureBadge'));
  assert.ok(!/<button|onClick/.test(row), 'logolar qatorida tugma/bosish yo\'q');
  for (const n of ['click', 'payme', 'paynet']) assert.ok(existsSync(new URL(`../public/pay/${n}.png`, import.meta.url)), `${n}.png`);
  const cart = read('src/pages/Cart/CartPage.jsx');
  assert.ok(cart.includes("const CARD_LOGOS = ['click', 'payme', 'paynet']"));
});

test('Paynet havolasi: buyurtma raqami `i` parametri bilan, boshqa hostga tegilmaydi', async () => {
  const { paynetOpenUrl } = await import('../src/pages/Cart/paymentPicker.js');
  assert.equal(paynetOpenUrl('https://app.paynet.uz/?m=55385', 'abc123'), 'https://app.paynet.uz/?m=55385&i=abc123');
  assert.equal(paynetOpenUrl('https://app.paynet.uz/?m=55385&i=eski', 'yangi'), 'https://app.paynet.uz/?m=55385&i=yangi');
  assert.equal(paynetOpenUrl('https://evil.example.com/?m=1', 'abc'), 'https://evil.example.com/?m=1');
  assert.equal(paynetOpenUrl('http://app.paynet.uz/?m=1', 'abc'), 'http://app.paynet.uz/?m=1');
  assert.equal(paynetOpenUrl('', 'abc'), '');
  assert.equal(paynetOpenUrl('https://app.paynet.uz/?m=55385', ''), 'https://app.paynet.uz/?m=55385');
});
