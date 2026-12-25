import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'vite';

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } });
const { buildStoreCategoryCards } = await server.ssrLoadModule('/src/lib/storeCategories.js');
const { layoutStoreMosaic, fitLabel } = await server.ssrLoadModule('/src/lib/storeMosaic.js');
const { SLOTS, CONCEPTS, SHAPES } = await server.ssrLoadModule('/src/data/storeCatMosaic.js');
const { storeCheckoutState: st } = await server.ssrLoadModule('/src/lib/storeCheckout.js');
const { translations } = await server.ssrLoadModule('/src/i18n/translations.js');
const { hasTelegramBack } = await server.ssrLoadModule('/src/lib/telegram.js');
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
  assert.ok(/<StoreCategoryGrid cards=\{gridCards\}/.test(p) && /\[allCard, \.\.\.catCards\]/.test(p));
  assert.ok(/sectionKey=\{openCat\.section\}[\s\S]{0,200}expanded[\s\S]{0,80}hideHead/.test(p), 'tanlangan kategoriya — yoyilgan setka, o‘z sarlavhasi bilan');
  assert.ok(/onBack=\{openCat \? closeCat : goBack\}/.test(p), 'tepadagi orqaga — avval kategoriyadan');
  assert.ok(/pushModal\(closeCatRef\)/.test(p), 'tizim/Telegram orqaga');
  assert.ok(/useEffect\(\(\) => \{ setOpenCat\(null\); \}, \[id\]\)/.test(p), 'boshqa do‘konga o‘tilsa yopiladi');
  assert.ok(!/\(market\.categories \|\| \[\]\)\.forEach/.test(p), 'eski mahsulot qatorlari (bo‘lim-karusel) do‘kondan olib tashlangan');
  assert.ok(/STORE_MENU_PREVIEW = 0/.test(src('src/hooks/queries.js')));
});

test('animatsiya: pog‘onali paydo bo‘lish, bosilish, silliq ko‘rinish almashishi, harakatni kamaytirish', () => {
  const css = src('src/components/StoreCategories/StoreCategories.css');
  for (const s of ['@keyframes scat-in', '@keyframes scat-slide', 'animation-delay: calc(min(var(--i, 0), 12) * 32ms)', '.scat:active', 'prefers-reduced-motion: reduce', '--u: calc(100vw / 853)']) assert.ok(css.includes(s), s);
  assert.ok(!/color-mix|:has\(/.test(css));
});

test('i18n: yangi kalitlar uch tilda', () => {
  for (const k of ['storeCategoriesTitle', 'storeAllProducts', 'storeCatCount', 'storeCatBack']) for (const l of ['uz', 'uzc', 'ru']) assert.ok(translations[l][k], `${l}.${k}`);
  assert.equal(Object.keys(translations.uz).length, Object.keys(translations.ru).length);
  assert.equal(Object.keys(translations.uz).length, Object.keys(translations.uzc).length);
});

const mk = (ids) => [{ id: '__all__', all: true, label: 'Barcha mahsulot', count: 9 }, ...ids.map((id) => ({ id, label: id, count: 1 }))];
const rects = (b) => b.items.map((i) => [i.slot.x, i.slot.y, i.slot.x + i.slot.w, i.slot.y + i.slot.h]);

test('mozaika: namunadagi kategoriyalar (eski va yangi server kalitlari) AYNAN o‘z joyida, kelish tartibidan qat’i nazar', () => {
  const old = ['pechenye', 'non', 'saryog', 'pishloq', 'sut', 'dengiz', 'kokat', 'kolbasa', 'gosht', 'sabzavot', 'choy', 'meva'];
  const neu = ['choy', 'pechenye', 'yangi_meva', 'yangi_sabzavot', 'gosht_mahsulotlari', 'kolbasa_sosiska', 'kokatlar', 'baliq_dengiz_mahsulotlari', 'sut_mahsulotlari', 'pishloq_mahsulotlari', 'sariyog_margarin', 'non_mahsulotlari'];
  for (const ids of [old, neu]) {
    const [first, second] = layoutStoreMosaic(mk(ids));
    assert.equal(first.items.length, 12);
    assert.ok(first.items.every((i) => i.atHome), 'hammasi o‘z slotida');
    assert.deepEqual(second.items.map((i) => [i.card.id, i.slot.id]), [['choy', 'full']]);
  }
  assert.deepEqual([0, 1, 2, 3, 4].map((r) => SLOTS.filter((s) => s.row === r).length), [3, 2, 2, 2, 3]);
  for (const c of CONCEPTS) assert.ok(existsSync(new URL(`../src/assets/store-cats/${c.id}.webp`, import.meta.url)), c.id);
  for (const s of SLOTS) assert.ok(!s.shape || SHAPES[s.shape], s.id);
});

test('mozaika: 1…60 kartochkada hech biri yo‘qolmaydi, ustma-ust tushmaydi, ekrandan chiqmaydi, teshik qolmaydi', () => {
  const pool = ['meva', 'gosht', 'sut', ...Array.from({ length: 56 }, (_, i) => `k${i}`)];
  for (let n = 0; n <= pool.length; n += 1) {
    const cards = mk(pool.slice(0, n)); const blocks = layoutStoreMosaic(cards);
    assert.deepEqual(blocks.flatMap((b) => b.items.map((i) => i.card.id)).sort(), cards.map((c) => c.id).sort());
    assert.equal(blocks[0].items[0].card.id, '__all__');
    for (const b of blocks) {
      const rs = rects(b);
      rs.forEach((r, i) => {
        assert.ok(r[0] >= 0 && r[2] <= 853);
        // To'lqin konturlar qirrasi namunadagidek 14 birlikkacha (≈6px) kirishadi — bundan ko'p emas
        rs.slice(i + 1).forEach((q) => assert.ok(Math.min(Math.min(r[2], q[2]) - Math.max(r[0], q[0]), Math.min(r[3], q[3]) - Math.max(r[1], q[1])) <= 14, `n=${n}`));
      });
      b.items.forEach((i) => assert.ok(/^\d+ \/ \d+$/.test(i.col) && /^\d+ \/ \d+$/.test(i.row) && !/^0| 0/.test(i.col)));
      assert.ok(Math.max(...rs.filter((r) => r[3] > Math.max(...rs.map((x) => x[3])) - 40).map((r) => r[2])) > 800, `oxirgi qator to‘liq, n=${n}`);
    }
  }
});

test('bitta namuna rasmi ikki kategoriyada takrorlanmaydi (pechenye bor bo‘lsa, shirinliklar o‘z rasmi bilan)', () => {
  const items = layoutStoreMosaic(mk(['shirinliklar', 'pechenye', 'baliq'])).flatMap((b) => b.items);
  const c = (id) => items.find((i) => i.card.id === id).concept?.id;
  assert.deepEqual([c('pechenye'), c('shirinliklar'), c('baliq')], ['qandolat', undefined, undefined]);
});

test('nom o‘lchami: uzun so‘z sig‘adi, ko‘pi bilan 2 qator', () => {
  assert.equal(fitLabel('Mevalar', 160, 27).fs, 27);
  const f = fitLabel('Замороженные продукты', 160, 27);
  assert.ok(f.fs < 27 && f.fs >= 16 && 12 * 0.7 * f.fs <= 161 && f.lines === 2);
});

test('yangi server: admin ro‘yxatida yo‘q katalog kaliti ham to‘g‘ri nom oladi (uch tilda)', () => {
  const m = { catalogCategories: [], categories: [{ value: 'gosht', label: "Mol va qo'y go'shti", ru: 'Говядина и баранина', emoji: '🥩' }] };
  const idx = { total: 1, catalog: [{ key: 'gosht_mahsulotlari', count: 1 }] };
  assert.equal(buildStoreCategoryCards({ menuIndex: idx, market: m, lang: 'uz' })[0].label, "Mol va qo'y go'shti");
  assert.equal(buildStoreCategoryCards({ menuIndex: idx, market: m, lang: 'ru' })[0].label, 'Говядина и баранина');
});

test('do‘kon sahifasi: yagona dizayn — doimiy tepa/past panel, tablar yo‘q; restoran avvalgidek', () => {
  const p = src('src/pages/Restaurant/RestaurantPage.jsx');
  assert.ok(/\{isStore \? \(\s*<StoreTopBar/.test(p) && /<RestaurantHero/.test(p));
  assert.ok(/\{!isStore && \(\s*<SectionChips/.test(p));
  assert.ok(/\{isStore \? \(\s*<StoreCheckout[\s\S]*?\) : \(\s*<>\s*<CartBar \/>\s*<BottomNav \/>/.test(p));
  assert.ok(p.includes('<StoreHeader restaurant={restaurant}') && p.includes('<StoreCatsTitle'));
  const css = src('src/components/StorePage/StorePage.css');
  for (const c of ['.sp-top', '.sp-checkout']) assert.ok(new RegExp(`\\${c} \\{[^}]*position: fixed`).test(css), c);
  assert.ok(css.includes('--tg-top-offset') && css.includes('--tg-bottom-offset'));
  // Platformalar farqi FAQAT orqaga matnida; nom qattiq yozilmagan
  const jsx = src('src/components/StorePage/StorePage.jsx');
  assert.equal((jsx.match(/isNativeApp\(\)/g) || []).length, 1);
  assert.ok(jsx.includes("isNativeApp() ? backLabel : 'Назад'") && !/AVAKADO/.test(jsx) && jsx.includes('{restaurant.name}'));
  const theme = src('src/styles/theme.css');
  assert.ok(theme.includes('html.chrome-hidden .sp-checkout'));   // oyna ochiqda panel tugmalarni yopmasin
});

test('pastki panel: minimalka faqat shu do‘kon mahsulotlaridan, yaqin manzil minimalkasi va bo‘sh savat', () => {
  const it = (rid, unitPrice, quantity) => ({ dish: { restaurantId: rid }, unitPrice, quantity });
  const base = { restaurantId: 's1', minOrder: 50000 };
  assert.deepEqual(st({ ...base, items: [] }), { subtotal: 0, count: 0, min: 50000, missing: 50000, ready: false });
  assert.equal(st({ ...base, items: [it('s1', 49999, 1)] }).ready, false);
  assert.equal(st({ ...base, items: [it('s1', 25000, 2)] }).ready, true);
  assert.equal(st({ ...base, items: [it('s2', 90000, 1)] }).ready, false);
  assert.equal(st({ ...base, nearMin: 20000, items: [it('s1', 20000, 1)] }).ready, true);
  assert.equal(st({ ...base, nearMin: null, items: [it('s1', 20000, 1)] }).ready, false);
  assert.equal(st({ restaurantId: 's1', minOrder: 0, items: [] }).ready, false);
  assert.equal(st({ restaurantId: 's1', minOrder: 0, items: [it('s1', 1000, 1)] }).ready, true);
});

test("Telegram'da faqat Telegram'ning o'z «Назад» tugmasi qoladi; iOS/Android va brauzerda — sahifaniki", async () => {
  const prev = globalThis.window;
  const make = (over) => ({ Telegram: { WebApp: { initData: 'x', platform: 'ios', BackButton: {}, isVersionAtLeast: () => true, ...over } } });
  try {
    for (const [name, win, expected] of [
      ['Telegram', make(), true],
      ['ilova / brauzer (SDK yo\'q)', {}, false],
      ['brauzer (SDK bor, Telegram emas)', make({ initData: '', platform: 'unknown' }), false],
      ['eski Telegram', make({ isVersionAtLeast: () => false }), false],
    ]) { globalThis.window = win; assert.equal(hasTelegramBack(), expected, name); }
  } finally { globalThis.window = prev; }
  for (const f of ['components/StorePage/StorePage', 'components/RestaurantPage/RestaurantHeader', 'pages/Food/FoodPage', 'pages/Favorites/FavoritesPage',
    'pages/Market/MarketProductsPage', 'pages/Reservation/MyReservationsPage', 'pages/Reservation/ReservationPage', 'pages/Reservation/PreOrderScreen',
    'pages/Discover/DiscoverDishesPage', 'pages/Cart/CartPage']) {
    assert.ok(readFileSync(new URL(`../src/${f}.jsx`, import.meta.url), 'utf8').includes('hasTelegramBack()'), f);
  }
});
