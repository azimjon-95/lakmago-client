/*
 * Mijoz: «Kuryer yo'lga chiqdi» (ilova ichida + push), jonli kuzatuv bloki, iOS qulf ekrani (Live Activity). node --test tests/liveTracking.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { courierProgress } from '../src/lib/courierProgress.js';

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('yo‘l ulushi: restoran → mijoz, kuryer joyidan; nuqta yo‘q — null', () => {
  const R = { lat: 41.0, lng: 71.0 }; const C = { lat: 41.04, lng: 71.0 };
  assert.equal(courierProgress(R, C, R), 0);
  assert.equal(courierProgress(R, C, C), 1);
  assert.equal(courierProgress(R, C, { lat: 41.02, lng: 71.0 }), 0.5);
  assert.equal(courierProgress(R, C, { lat: 40.9, lng: 71.0 }), 0, 'teskari tomonda — 0');
  assert.equal(courierProgress(R, C, null), null);
});

test('push bosilsa — faqat kuzatuv sahifasi (begona url ochilmaydi)', async () => {
  const s = src('src/lib/promoPush.js');
  assert.match(s, /\/\^\\\/order\\\/track\\\/\[a-f\\d\]\{24\}\$\/i/);
  assert.match(s, /if \(d\.type === 'order'\) \{\s*const url = safeOrderUrl\(d\.url\);/);
  assert.match(s, /createChannel\(\{ id: 'orders', [^}]*importance: 5[^}]*sound: 'courier\.wav'/);
  assert.match(s, /createChannel\(\{ id: 'orders_live', [^}]*importance: 2/);
});

test('ruxsat tranzaksion nuqtada (kuzatuv sahifasi), ilova ochilishida EMAS', () => {
  const track = src('src/pages/OrderTrack/OrderTrackPage.jsx');
  assert.match(track, /shouldAskOrderAlerts\(\)/);
  assert.match(track, /acceptOrderAlerts\(\)/);
  for (const f of ['src/App.jsx', 'src/main.jsx', 'src/components/OrderLive/OrderLiveAlerts.jsx']) {
    assert.ok(!/acceptOrderAlerts|requestPermissions/.test(src(f)), `${f}: ochilishda ruxsat so‘ralmaydi`);
  }
});

test('ilova ichida banner + ovoz: App’da o‘rnatilgan, bir marta (sessionStorage), delivering/delivered', () => {
  assert.match(src('src/App.jsx'), /\{!showSplash && <OrderLiveAlerts \/>\}/);
  const a = src('src/components/OrderLive/OrderLiveAlerts.jsx');
  assert.match(a, /\['delivering', 'delivered'\]\.includes\(status\)/);
  assert.match(a, /if \(seen\(\)\.has\(key\)\) return;/);
  assert.match(a, /playOrderChime\(\)/);
  assert.match(a, /showCourierActivity\(orderId, \{\}\)/);
});

test('kuzatuv sahifasi: Yandex Go uslubidagi blok (daqiqa + yo‘l chizig‘i), iOS jonli blok ochiladi/yopiladi', () => {
  const t = src('src/pages/OrderTrack/OrderTrackPage.jsx');
  assert.match(t, /data-testid="ot-ride"/);
  assert.match(t, /className="ot-ride__bike" style=\{\{ left:/);
  assert.match(t, /showCourierActivity\(tr\.id, \{/);
  assert.match(t, /endCourierActivity\(tr\.id, liveStatus\)/);
});

test('ovoz fayli uch joyda (veb, Android res/raw, iOS bundle) va bir xil', () => {
  const files = ['public/sounds/courier.wav', 'android/app/src/main/res/raw/courier.wav', 'ios/App/App/courier.wav'];
  const sizes = files.map((f) => { assert.ok(existsSync(new URL(`../${f}`, import.meta.url)), f); return statSync(new URL(`../${f}`, import.meta.url)).size; });
  assert.ok(sizes.every((x) => x === sizes[0] && x > 10000 && x < 400000));
});

test('iOS: plagin ro‘yxatda, Xcode loyihasida, Info.plist; Swift ContentState = server/JS kalitlari', () => {
  assert.match(src('ios/App/App/MainViewController.swift'), /registerPluginInstance\(LiveActivityPlugin\(\)\)/);
  const pbx = src('ios/App/App.xcodeproj/project.pbxproj');
  for (const f of ['LiveActivityPlugin.swift in Sources', 'LokmaGoActivityAttributes.swift in Sources', 'courier.wav in Resources']) assert.ok(pbx.includes(f), f);
  assert.equal(pbx.split('{').length, pbx.split('}').length, 'pbxproj qavslari muvozanatda');
  const plist = src('ios/App/App/Info.plist');
  assert.match(plist, /<key>NSSupportsLiveActivities<\/key>\s*<true\/>/);
  const swift = src('ios/App/App/LokmaGoActivityAttributes.swift');
  const js = src('src/lib/liveActivity.js');
  for (const k of ['status', 'etaMin', 'courierName', 'progress', 'label', 'arrived']) {
    assert.ok(swift.includes(`public var ${k}:`), `Swift ${k}`);
    assert.ok(new RegExp(`\\b${k}[,:]`).test(js), `JS ${k}`);
  }
  assert.match(src('ios/App/App/LiveActivityPlugin.swift'), /jsName = "LiveActivity"/);
});
