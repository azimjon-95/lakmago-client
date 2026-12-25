import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } });
const { buildStoreCategoryCards, layoutStoreRows } = await server.ssrLoadModule('/src/lib/storeCategories.js');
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
  for (const s of ['@keyframes scat-in', '@keyframes scat-slide', 'animation-delay: calc(min(var(--i, 0), 16) * 34ms)', '.scat:active', 'prefers-reduced-motion: reduce', '.scat-row[data-size="5"]', '.scat-row[data-size="3"] .scat-cell:nth-child(2)']) assert.ok(css.includes(s), s);
  assert.ok(!/color-mix|:has\(/.test(css));
});

test('i18n: yangi kalitlar uch tilda', () => {
  for (const k of ['storeCategoriesTitle', 'storeAllProducts', 'storeCatCount', 'storeCatBack']) for (const l of ['uz', 'uzc', 'ru']) assert.ok(translations[l][k], `${l}.${k}`);
  assert.equal(Object.keys(translations.uz).length, Object.keys(translations.ru).length);
  assert.equal(Object.keys(translations.uz).length, Object.keys(translations.uzc).length);
});

test('qatorlar tartibsiz: 2 · 3 · 5 · 3 · 4 …, hamma kartochka bir martadan, tartibi saqlanadi', () => {
  const cards = Array.from({ length: 29 }, (_, i) => ({ id: `c${i}`, label: `Nom ${i}` }));
  const rows = layoutStoreRows(cards);
  assert.deepEqual(rows.slice(0, 5).map((r) => r.size), [2, 3, 5, 3, 4]);
  assert.deepEqual(rows.flatMap((r) => r.items.map((x) => x.card.id)), cards.map((c) => c.id));
  assert.deepEqual(rows.flatMap((r) => r.items.map((x) => x.index)), cards.map((_, i) => i));
  assert.ok(rows.every((r) => r.size >= 1 && r.size <= 5));
});

test('uzun nomli kartochka tor (5/4 talik) qatorga tushmaydi — qator kichraytiriladi', () => {
  const short = (i) => ({ id: `s${i}`, label: 'Choy' });
  const long = { id: 'l', label: 'Konserva mahsulotlari' };
  const rows = layoutStoreRows([short(0), short(1), short(2), short(3), long, short(5), short(6), short(7)]);
  // 2-qator 3 ta; 3-qator (5 talik) ichida "Konserva mahsulotlari" bor → 4 yoki 3 ga tushadi
  assert.ok(rows[2].size < 5);
  assert.ok(!rows.some((r) => r.size >= 5 && r.items.some((x) => x.card.id === 'l')));
  assert.deepEqual(layoutStoreRows([]), []);
  assert.equal(layoutStoreRows([short(0)])[0].size, 1);
});

test('do‘kon sahifasi: banner yo‘q (StoreTopBar), tablar (chips) yo‘q, oq fon; restoranda hammasi avvalgidek', () => {
  const p = src('src/pages/Restaurant/RestaurantPage.jsx');
  assert.ok(/\{isStore \? \(\s*<StoreTopBar/.test(p) && /<RestaurantHero/.test(p));
  assert.ok(/\{!isStore && \(\s*<SectionChips/.test(p));
  assert.ok(p.includes("restaurant-page--store") && p.includes("rp-sheet--plain"));
  const css = src('src/components/RestaurantPage/RestaurantHeader.css');
  for (const s of ['.restaurant-page--store', '.rp-topbar', '.rp-sheet--plain']) assert.ok(css.includes(s), s);
});
