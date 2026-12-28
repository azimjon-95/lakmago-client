/* Splash: avval faqat splash, sahifa — ma'lumot kelgach (lib/splashGate.js, index.html #boot). npm run test:splash */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isContentReady, shouldLeave, MIN_MS, MAX_MS, QUIET_MS } from '../src/lib/splashGate.js';

const q = (key, { active = true, data, fetchStatus = 'idle' } = {}) => ({ queryKey: key, isActive: () => active, state: { data, fetchStatus } });
const ok = { pageMounted: true, districtReady: true, authStatus: 'failed', queries: [q(['restaurants'], { data: [] })] };

test('ma’lumot kelgan — tayyor (mehmon ham: auth "failed" bloklamaydi)', () => {
  assert.equal(isContentReady(ok), true);
  assert.equal(isContentReady({ ...ok, authStatus: 'done' }), true);
});
test('sahifa kodi, tuman yoki auth hali kutilmoqda — tayyor emas', () => {
  assert.equal(isContentReady({ ...ok, pageMounted: false }), false);
  assert.equal(isContentReady({ ...ok, districtReady: false }), false);
  assert.equal(isContentReady({ ...ok, authStatus: 'pending' }), false);
});
test('ekrandagi so‘rov ma’lumotsiz yuklanmoqda — kutiladi', () => {
  assert.equal(isContentReady({ ...ok, queries: [q(['banners'], { fetchStatus: 'fetching' })] }), false);
});
test('kutilmaydi: keshdagi ma’lumot fonda yangilanyapti, xato, oflayn, ekranda yo‘q, dishes/all', () => {
  const queries = [
    q(['restaurants'], { data: [1], fetchStatus: 'fetching' }), q(['banners']), q(['ads', 'banner'], { fetchStatus: 'paused' }),
    q(['x'], { active: false, fetchStatus: 'fetching' }), q(['dishes', 'all'], { fetchStatus: 'fetching' }),
  ];
  assert.equal(isContentReady({ ...ok, queries }), true);
});
test('yopilish: kamida MIN_MS, QUIET_MS uzluksiz tayyor; MAX_MS dan ortiq ushlab turmaydi', () => {
  const at = (now, readySince) => shouldLeave({ now, startedAt: 0, readySince });
  assert.equal(at(MIN_MS - 1, 0), false);
  assert.equal(at(MIN_MS, 0), true);
  assert.equal(at(3000, 3000 - QUIET_MS + 1), false);
  assert.equal(at(3000, 3000 - QUIET_MS), true);
  assert.equal(at(MAX_MS - 1, null), false);
  assert.equal(at(MAX_MS, null), true);
});
test('katalog tumani: /districts kelguncha oxirgi sozlama, keyin faqat server javobi', async () => {
  const { catalogMeta } = await import('../src/store/district.js');
  const hint = { catalogFilterEnabled: true, supported: ['pop'] };
  const meta = { catalogFilterEnabled: false, supported: [] };
  assert.equal(catalogMeta({ ready: false, meta: null, hint }), hint);
  assert.equal(catalogMeta({ ready: true, meta, hint }), meta);
  assert.equal(catalogMeta({ ready: true, meta: null, hint }), null);   // server xato/o'chirgan — filtr yo'q
});
test('index.html: splash HTML’da, u turguncha sahifa ko‘rinmaydi, zaxira taymer bor', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /<div id="boot"[^>]*><img src="\/splash-courier\.svg"/);
  assert.match(html, /html\.boot-on body > :not\(#boot\) \{ opacity: 0 !important/);
  assert.match(html, /setTimeout\(function \(\) \{ el\.classList\.remove\('boot-on'\)/);
  assert.match(readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8'), /<Suspense[\s\S]*<PageMounted \/>[\s\S]*<\/Suspense>/);
});
