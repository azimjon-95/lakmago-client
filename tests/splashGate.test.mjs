/* Splash: avval faqat splash, sahifa — ma'lumot kelgach (lib/splashGate.js, index.html #boot). npm run test:splash */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isContentReady, shouldLeave, visibleSince, MIN_MS, MAX_MS, QUIET_MS } from '../src/lib/splashGate.js';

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
test('yopilish: kamida 2.5 soniya, ma’lumot kelmasa davom etadi, MAX_MS dan ortiq ushlab turmaydi', () => {
  assert.equal(MIN_MS, 2500);
  const at = (now, readySince, shownAt = 0) => shouldLeave({ now, mountedAt: 0, shownAt, readySince });
  assert.equal(at(2499, 0), false);                        // ma'lumot darhol keldi — baribir 2.5 soniya
  assert.equal(at(2500, 0), true);
  assert.equal(at(5000, null), false);                     // 2.5 soniyada kelmadi — davom etadi
  assert.equal(at(5000, 5000 - QUIET_MS + 1), false);
  assert.equal(at(5000, 5000 - QUIET_MS), true);           // keldi — yopiladi
  assert.equal(at(3000, 0, null), false);                  // kuryer hali ko'rinmagan — sanoq boshlanmagan
  assert.equal(at(MAX_MS - 1, null), false);
  assert.equal(at(MAX_MS, null, null), true);
});
test('2.5 soniya kuryer KO‘RINGAN paytdan: kod yuklanishi kiradi, Telegram o‘z oynasi ortidagi vaqt — yo‘q', () => {
  assert.equal(visibleSince({ posterAt: 100, mountedAt: 900, inTelegram: false }), 100);
  assert.equal(visibleSince({ posterAt: 100, mountedAt: 900, inTelegram: true }), 900);
  assert.equal(visibleSince({ posterAt: 1200, mountedAt: 900, inTelegram: true }), 1200);
  assert.equal(visibleSince({ posterAt: 0, mountedAt: 900, inTelegram: false }), null);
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
  assert.match(html, /<div id="boot"[^>]*><div class="stage"><\/div><\/div>/);
  assert.match(html, /s\.src = '\/splash\/rider\.js'/);
  assert.match(html, /poster\.style\.visibility = 'hidden'/);         // native qoplama <img> orqali tayyorlikni biladi — o'chirilmaydi
  assert.doesNotMatch(html, /rel="preload"[^>]*splash/);              // landing splash'ni yuklamaydi
  assert.match(html, /html\.boot-on body > :not\(#boot\) \{ opacity: 0 !important/);
  assert.match(html, /setTimeout\(function \(\) \{ el\.classList\.remove\('boot-on'\)/);
  assert.match(readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8'), /<Suspense[\s\S]*<PageMounted \/>[\s\S]*<\/Suspense>/);
});

test('kuryer o‘lchami uch joyda bir xil: veb, iOS LaunchScreen, Android SplashCover', () => {
  const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  const html = src('index.html');
  const ios = src('ios/App/App/Base.lproj/LaunchScreen.storyboard');
  const android = src('android/app/src/main/java/uz/lokmago/app/SplashCover.java');
  assert.match(html, /width: min\(100%, 134\.83vh, 560px\); aspect-ratio: 360 \/ 267/);
  assert.ok(/multiplier="360:267"/.test(ios) && /relation="lessThanOrEqual" constant="560"/.test(ios) && /image="SplashCourier"/.test(ios));
  assert.ok(/360f \/ 267f/.test(android) && /MAX_WIDTH_DP = 560/.test(android) && /0xFF022935, 0xFF04303D, 0xFF073846/.test(android));
  assert.match(html, /#022935 0%, #04303d 50%, #073846 100%/);
  assert.match(src('android/app/src/main/java/uz/lokmago/app/MainActivity.java'), /SplashCover\.attach/);
  assert.match(src('ios/App/App/MainViewController.swift'), /UIStoryboard\(name: "LaunchScreen"/);
});
test('kuryer harakati faqat transform/compositor: asosiy oqim band bo‘lsa ham qotmaydi', () => {
  const js = readFileSync(new URL('../public/splash/rider.js', import.meta.url), 'utf8');
  const code = js.slice(js.indexOf('(function'));
  assert.doesNotMatch(code, /Worker|OffscreenCanvas|getContext|setInterval|dashoffset/);
  assert.match(code, /%\{transform:/);
  assert.match(code, /will-change:transform/);
  const D = JSON.parse(code.match(/var D = (\{.*\});/)[1]);
  for (const l of D.l) {
    if (l === 'chain') continue;
    assert.ok(D.s[l[0]], l[0]);
    if (typeof l[1] === 'number') assert.ok(D.t[l[1]], l[0]);
  }
  // 1 soniyalik sikl uzilishsiz: oxirgi kadr = birinchi (shatun — to'liq aylanish)
  for (const t of D.t) { const [a, b] = [t[0], t.at(-1)]; assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.05 && Math.abs((b[2] - a[2]) % 360) < 0.05); }
});
