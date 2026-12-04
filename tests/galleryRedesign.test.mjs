import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const jsx = read('src/components/RestaurantPage/RestaurantCoverGallery.jsx');
const css = read('src/components/RestaurantPage/RestaurantCoverGallery.css');

test('galereya yangi dizaynda: orqaga, belgi, sarlavha, restoran nomi, hisoblagich, strelkalar, to\'liq ekran, mayda rasmlar', () => {
  for (const c of ['rcg__back', 'rcg__ico', 'rcg__title', 'rcg__sub', 'rcg__count', 'rcg__nav--prev', 'rcg__nav--next', 'rcg__full', 'rcg__thumbs']) {
    assert.ok(jsx.includes(c), c);
  }
  assert.ok(jsx.includes("t('galleryTitle')") && jsx.includes('{name &&'), 'sarlavha tarjimadan, ostida restoran NOMI');
});

test('bitta restoranga bog\'lanmagan: qattiq yozilgan restoran/taom matni yo\'q', () => {
  assert.ok(!/Totli|TOTLI|Tort va shirinlik|shirinlik/i.test(jsx + css));
});

test('ranglar app tokenlaridan (brend), qattiq yozilgan to\'q sariq emas faqat zaxira sifatida', () => {
  assert.match(css, /background: var\(--brand, #FF5C00\)/);
  assert.match(css, /var\(--canvas, #fff\)/);
  assert.ok(css.includes('.rcg__thumbs button.is-on::after'), 'faol mayda rasmda ✓');
});

test('eski xatti-harakatlar saqlangan: portal, orqaga tugmasi, Esc, xato rasm, pastga sudrab yopish', () => {
  assert.match(jsx, /createPortal/); assert.match(jsx, /useModalBackClose/); assert.match(jsx, /Escape/); assert.match(jsx, /onError/);
  assert.match(jsx, /drag > 110/);
});

test('to\'liq ekran: kenglik o\'zgarganda joriy rasmda qoladi, rasm kesilmaydi (contain)', () => {
  assert.match(jsx, /useLayoutEffect/);
  assert.match(css, /\.rcg\.is-full \.rcg__slide img \{ object-fit: contain; \}/);
});

test('tarjima: galleryTitle va galleryFull — uz, uzc, ru', async () => {
  const { translations: tr } = await import('../src/i18n/translations.js');
  for (const l of ['uz', 'uzc', 'ru']) { assert.ok(tr[l].galleryTitle && tr[l].galleryFull, l); }
  assert.equal(tr.uz.galleryTitle, 'Rasmlar galereyasi');
  const n = ['uz', 'uzc', 'ru'].map((l) => Object.keys(tr[l]).length);
  assert.equal(new Set(n).size, 1, `kalitlar soni teng: ${n}`);
});
