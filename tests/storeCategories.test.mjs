import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } });
const { buildStoreCategoryCards } = await server.ssrLoadModule('/src/lib/storeCategories.js');
const { translations } = await server.ssrLoadModule('/src/i18n/translations.js');
await server.close();

const market = {
  catalogCategories: [
    { key: 'choy', uz: 'Choy', uzc: 'Чой', ru: 'Чай', emoji: '🍵', imageUrl: 'https://cdn.example/choy.webp' },
    { key: 'shaxsiy_gigiyena', uz: 'Shaxsiy gigiyena', uzc: 'Шахсий гигиена', ru: 'Личная гигиена', emoji: '🧴', imageUrl: '' },
  ],
  categories: [{ value: 'meva', label: 'Mevalar', ru: 'Фрукты', emoji: '🍎' }, { value: 'sut', label: 'Sut', ru: 'Молоко', emoji: '🥛' }],
};

test('yangi server: katalog kategoriyalari admin tartibida, rasm (server → papka → emoji), bo‘sh kategoriya chiqmaydi, "Boshqa" oxirida', () => {
  const idx = { total: 40, sale: 0, sections: [], catalog: [{ key: '__other__', count: 4 }, { key: 'shaxsiy_gigiyena', count: 7 }, { key: 'choy', count: 9 }, { key: 'eski_kalit', count: 2 }, { key: 'tuz', count: 0 }] };
  const cards = buildStoreCategoryCards({ menuIndex: idx, market, lang: 'uz', otherLabel: 'Boshqa' });
  assert.deepEqual(cards.map((c) => c.id), ['choy', 'shaxsiy_gigiyena', 'eski_kalit', '__other__']);
  assert.deepEqual(cards.map((c) => c.section), ['cat:choy', 'cat:shaxsiy_gigiyena', 'cat:eski_kalit', 'cat:__other__']);
  assert.equal(cards[0].image, 'https://cdn.example/choy.webp');      // admin yuklagan rasm ustun
  assert.ok(cards[1].image, 'bo‘lim papkasidagi rasm');                // src/assets/market-cats/shaxsiy_gigiyena.webp
  assert.equal(cards[2].label, 'Eski kalit');                          // ro'yxatda yo'q kalit yo'qolmaydi
  assert.equal(cards[3].label, 'Boshqa');
  assert.equal(cards.reduce((a, c) => a + c.count, 0), 22);            // 0 sonli (tuz) chiqmaydi
  assert.equal(buildStoreCategoryCards({ menuIndex: idx, market, lang: 'ru' })[1].label, 'Личная гигиена');
});

test('eski server (catalog yo‘q): marketCategory bo‘limlari — avvalgi section kaliti bilan', () => {
  const idx = { total: 10, sale: 0, sections: [{ key: 'sut', count: 3 }, { key: 'meva', count: 5 }, { key: '__other__', count: 2 }] };
  const cards = buildStoreCategoryCards({ menuIndex: idx, market, lang: 'uz', otherLabel: 'Boshqa' });
  assert.deepEqual(cards.map((c) => [c.section, c.count]), [['meva', 5], ['sut', 3], ['__other__', 2]]);
  assert.deepEqual(buildStoreCategoryCards({ menuIndex: null, market }), []);
});

test('RestaurantPage: do‘konda kartochkalar, kategoriya ko‘rinishi, orqaga tugmasi', () => {
  const p = src('src/pages/Restaurant/RestaurantPage.jsx');
  assert.ok(/out\.push\(\[CATS_TAB, \{ key: CATS_TAB, count: menuIndex\.total \}\]\)/.test(p));
  assert.ok(/<StoreCategoryGrid cards=\{\[allCard, \.\.\.catCards\]\}/.test(p));
  assert.ok(/sectionKey=\{openCat\.section\}[\s\S]{0,200}expanded[\s\S]{0,80}hideHead/.test(p), 'tanlangan kategoriya — yoyilgan setka, o‘z sarlavhasi bilan');
  assert.ok(/onBack=\{openCat \? closeCat : goBack\}/.test(p), 'tepadagi orqaga — avval kategoriyadan');
  assert.ok(/pushModal\(closeCatRef\)/.test(p), 'tizim/Telegram orqaga');
  assert.ok(/useEffect\(\(\) => \{ setOpenCat\(null\); \}, \[id\]\)/.test(p), 'boshqa do‘konga o‘tilsa yopiladi');
  assert.ok(!/\(market\.categories \|\| \[\]\)\.forEach/.test(p), 'eski mahsulot qatorlari (bo‘lim-karusel) do‘kondan olib tashlangan');
  assert.ok(/STORE_MENU_PREVIEW = 0/.test(src('src/hooks/queries.js')));
});

test('animatsiya: pog‘onali paydo bo‘lish, bosilish, silliq ko‘rinish almashishi, harakatni kamaytirish', () => {
  const css = src('src/components/StoreCategories/StoreCategories.css');
  for (const s of ['@keyframes scat-in', '@keyframes scat-slide', 'animation-delay: calc(min(var(--i, 0), 14) * 34ms)', '.scat:active', 'prefers-reduced-motion: reduce', 'repeat(3, minmax(0, 1fr))']) assert.ok(css.includes(s), s);
  assert.ok(!/color-mix|:has\(/.test(css));
});

test('i18n: yangi kalitlar uch tilda', () => {
  for (const k of ['storeCategoriesTitle', 'storeAllProducts', 'storeCatCount', 'storeCatBack']) for (const l of ['uz', 'uzc', 'ru']) assert.ok(translations[l][k], `${l}.${k}`);
  assert.equal(Object.keys(translations.uz).length, Object.keys(translations.ru).length);
  assert.equal(Object.keys(translations.uz).length, Object.keys(translations.uzc).length);
});
