/* Taom modali ochiq: pastki menyu, savat paneli, operator va faol buyurtma belgisi yashirinadi. `node --test tests/dishModalChrome.test.mjs` */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const rd = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('DishModal ochilganda <html> ga sinf qo‘yadi va yopilganda (hisoblagich 0) olib tashlaydi', () => {
  const j = rd('../src/components/DishModal.jsx');
  assert.ok(/classList\.add\('dish-modal-open'\)/.test(j) && /classList\.remove\('dish-modal-open'\)/.test(j));
  assert.ok(/dishModalsOpen === 0/.test(j), 'hisoblagich: ikki modal almashganda erta o‘chmaydi');
  assert.ok(/useHideChromeWhileOpen\(\);/.test(j));
});

test('CSS: menyu, savat paneli, operator va faol buyurtma belgisi yashiriladi', () => {
  const c = rd('../src/components/cards/DishModal.css');
  for (const sel of ['.bottom-nav--host', '.cart-bar-wrap', '.support-fab', '.aob', '.active-order-badge']) {
    assert.ok(c.includes(`html.dish-modal-open ${sel}`), sel);
  }
  assert.ok(/pointer-events: none !important/.test(c));
});

test('selektorlar haqiqiy sinflarga mos', () => {
  assert.ok(rd('../src/components/BottomNav/BottomNav.jsx').includes('bottom-nav--host'));
  assert.ok(rd('../src/components/SupportChat/SupportChat.jsx').includes('support-fab'));
  assert.ok(/\.cart-bar-wrap/.test(rd('../src/components/cards/CartBar.css')));
});
