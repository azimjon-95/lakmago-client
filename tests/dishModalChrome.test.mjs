/* To'liq ekranli oynalar ochiq: pastki menyu, savat paneli, operator va faol buyurtma belgisi yashirinadi. `npm run test:dish-modal-chrome` */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const rd = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

function fakeDom() {
  const set = new Set();
  globalThis.document = { documentElement: { classList: { add: (c) => set.add(c), remove: (c) => set.delete(c), contains: (c) => set.has(c) } } };
  return set;
}

test('hisoblagich: oxirgi oyna yopilgandagina menyu qaytadi, qaytish paytida chrome-returning', async () => {
  const set = fakeDom();
  const { hideChromeAcquire } = await import('../src/hooks/useHideChrome.js');
  const a = hideChromeAcquire(); assert.ok(set.has('chrome-hidden'));
  const b = hideChromeAcquire(); a();
  assert.ok(set.has('chrome-hidden'), 'ikkinchi oyna hali ochiq — menyu qaytmaydi');
  b(); b(); // ikki marta chaqirish xavfsiz
  assert.ok(!set.has('chrome-hidden') && set.has('chrome-returning'), 'yopilgach yumshoq qaytish boshlanadi');
  const c = hideChromeAcquire(); assert.ok(set.has('chrome-hidden') && !set.has('chrome-returning'), 'tez qayta ochilsa — qaytish bekor');
  c();
  await new Promise((r) => setTimeout(r, 500));
  assert.ok(!set.has('chrome-returning'), '450 ms dan keyin sinf tozalanadi');
});

test('hamma ochiladigan oyna/varaq umumiy ikki ilgak orqali menyuni yashiradi', () => {
  assert.ok(/useHideChrome\(\);/.test(rd('../src/hooks/useSheetDrag.js')), 'pastdan chiqadigan varaqlar (taom, manzillar, shartlar, yangilanish...)');
  assert.ok(/useHideChrome\(isOpen\);/.test(rd('../src/hooks/useModalBackClose.js')), 'orqaga tugmasi bilan yopiladigan oynalar (manzil oqimi, kirish, filtr, to‘lov...)');
  // takrorlanuvchi qo‘lda chaqiruvlar qolmagan
  for (const f of ['DishModal.jsx', 'RestaurantInfoSheet.jsx', 'AddressFlow/AddressFlow.jsx', 'AuthGate/AuthGateModal.jsx']) {
    assert.ok(!/useHideChrome/.test(rd(`../src/components/${f}`)), f);
  }
});

test('CSS: menyu, savat paneli, operator va faol buyurtma belgisi yashiriladi; qaytish yumshoq', () => {
  const c = rd('../src/styles/theme.css');
  for (const sel of ['.bottom-nav--host', '.cart-bar-wrap', '.support-fab', '.aob', '.active-order-badge']) {
    assert.ok(c.includes(`html.chrome-hidden ${sel}`), sel);
  }
  assert.ok(/html\.chrome-returning \.bottom-nav--host[\s\S]*cubic-bezier/.test(c), 'qaytish animatsiyasi');
  assert.ok(/prefers-reduced-motion/.test(c.slice(c.indexOf('chrome-hidden'))));
});

test('selektorlar haqiqiy sinflarga mos', () => {
  assert.ok(rd('../src/components/BottomNav/BottomNav.jsx').includes('bottom-nav--host'));
  assert.ok(rd('../src/components/SupportChat/SupportChat.jsx').includes('support-fab'));
  assert.ok(/\.cart-bar-wrap/.test(rd('../src/components/cards/CartBar.css')));
});
