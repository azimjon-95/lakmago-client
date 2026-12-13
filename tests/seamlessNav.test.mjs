/*
 * «Ilova qayta yuklanmasin» (2026-12): scroll xotirasi va ilovaga issiq qaytish.
 * npm run test:seamless
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const store = new Map();
globalThis.sessionStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.localStorage = globalThis.sessionStorage;

const { createServer } = await import('vite');
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } });
const { restoreStep, saveScroll, readScroll, RESTORE_TIMEOUT_MS } = await server.ssrLoadModule('/src/lib/scrollMemory.js');
const { decideResume, isRestorable, RESUME_WINDOW_MS } = await server.ssrLoadModule('/src/lib/resumeState.js');
test.after(() => server.close());
const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('scroll: sahifa hali qisqa — kutadi, yetarli bo‘lsa — boradi', () => {
  assert.equal(restoreStep({ target: 3544, maxScroll: 1541, elapsed: 100, userMoved: false }), 'wait');
  assert.equal(restoreStep({ target: 3544, maxScroll: 4800, elapsed: 120, userMoved: false }), 'scroll');
  assert.equal(restoreStep({ target: 3544, maxScroll: 1541, elapsed: RESTORE_TIMEOUT_MS, userMoved: false }), 'scroll', 'vaqt tugasa — iloji boricha yaqin');
  assert.equal(restoreStep({ target: 3544, maxScroll: 4800, elapsed: 10, userMoved: true }), 'stop', 'mijoz o‘zi aylantirsa — aralashmaymiz');
});

test('scroll: har tarix yozuvi alohida, eng yangilari saqlanadi', () => {
  saveScroll('a', 3544.4);
  saveScroll('b', 0);
  assert.equal(readScroll('a'), 3544);
  assert.equal(readScroll('b'), 0);
  assert.equal(readScroll('yo‘q'), null);
  for (let i = 0; i < 80; i++) saveScroll(`k${i}`, i);
  assert.equal(readScroll('a'), null, 'eski yozuvlar chiqib ketadi (60 ta)');
  assert.equal(readScroll('k79'), 79);
});

const base = { native: true, pathname: '/', hasDeepLink: false, now: 1_000_000_000 };
const saved = (over) => ({ path: '/restaurant/abc123', y: 820, at: base.now - 60_000, ...over });

test('qaytish: OS yopgan ilova 30 daqiqa ichida — o‘sha sahifa va joy', () => {
  assert.deepEqual(decideResume({ ...base, saved: saved() }), { path: '/restaurant/abc123', y: 820 });
  assert.deepEqual(decideResume({ ...base, saved: saved({ path: '/market/products?cat=meva', y: 0 }) }), { path: '/market/products?cat=meva', y: 0 });
  assert.deepEqual(decideResume({ ...base, saved: saved({ path: '/', y: 2400 }) }), { path: '/', y: 2400 }, 'bosh sahifada ham joy');
});

test('qaytish: tiklanmaydigan holatlar', () => {
  assert.equal(decideResume({ ...base, saved: saved({ at: base.now - RESUME_WINDOW_MS - 1 }) }), null, 'uzoq vaqt — yangidan');
  assert.equal(decideResume({ ...base, native: false, saved: saved() }), null, 'Telegram/brauzer — tegilmaydi');
  assert.equal(decideResume({ ...base, hasDeepLink: true, saved: saved() }), null, 'havola/push ustun');
  assert.equal(decideResume({ ...base, pathname: '/food/x', saved: saved() }), null, 'ilova boshqa sahifada ochilgan');
  assert.equal(decideResume({ ...base, saved: saved({ path: '/privacy' }) }), null);
  assert.equal(decideResume({ ...base, saved: saved({ path: 'https://evil.uz/' }) }), null);
  assert.equal(decideResume({ ...base, saved: saved({ at: base.now + 5000 }) }), null, 'soat orqaga ketgan');
  assert.equal(decideResume({ ...base, saved: null }), null);
});

test('qaytariladigan sahifalar ro‘yxati', () => {
  for (const p of ['/', '/cart', '/orders', '/order/track/665f', '/restaurant/r1/reserve', '/food/d1', '/weddings/venue/oq-saroy', '/discover/new', '/search?q=lavash']) {
    assert.ok(isRestorable(p), p);
  }
  for (const p of ['/privacy', '/restaurant', '/restaurant/a/b', '//evil', '/landing', '']) assert.ok(!isRestorable(p), p);
});

test('ulanishlar: App, main, index.html, yangilanish, ikonka', () => {
  const app = src('src/App.jsx');
  assert.match(app, /<ScrollMemory \/>/);
  assert.match(app, /<ResumeMemory \/>/);
  assert.ok(!/ScrollToTop/.test(app));
  const main = src('src/main.jsx');
  assert.ok(main.indexOf('restoreResume(') < main.indexOf('restoreLastHome();'), 'issiq qaytish — oxirgi bo‘limdan oldin');
  assert.ok(main.indexOf('restoreResume(') < main.indexOf('createRoot('), 'render’dan oldin');
  const html = src('index.html');
  assert.match(html, /lokma_resume_v1/);
  assert.match(html, /1800000/, 'index.html oynasi RESUME_WINDOW_MS bilan bir xil');
  assert.equal(RESUME_WINDOW_MS, 1_800_000);
  const upd = src('src/components/AppUpdate/AppUpdate.jsx');
  assert.ok(upd.indexOf('touchResume()') < upd.indexOf('await applyIfIdle('), 'yangilanishdan oldin joy eslanadi');
  const icon = src('src/lib/appIcon.js');
  assert.match(icon, /else applyPendingIcon\(\)/, 'Android ikonka — faqat fonda');
  const sm = src('src/lib/scrollMemory.js');
  assert.match(sm, /scrollRestoration = 'manual'/);
  assert.match(sm, /useLayoutEffect\(\(\) => \{\n    const prevPath/, 'kalit DOM almashgan zahoti yangilanadi');
});
