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
  assert.match(html, /new Worker\('\/splash\/worker\.js'\)/);          // asosiy oqim band bo'lsa ham qotmaydi
  assert.match(html, /im\.src = '\/splash-courier\.svg'/);            // zaxira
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
test('rig: har bir chizma bo‘lagi atlasda va har harakat jadvalda bor', () => {
  const rig = JSON.parse(readFileSync(new URL('../public/splash/rig.json', import.meta.url), 'utf8'));
  for (const [name, track] of rig.ops) {
    if (name !== '@chain') assert.ok(rig.sprites[name], name);
    if (track && track[0] !== '@') for (const t of track.split('>')) assert.equal(rig.tracks[t]?.length, rig.steps * 3, t);
  }
  assert.equal(rig.chain.length, rig.steps + 1);
});
