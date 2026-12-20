/* Yopilish taymeri: mantiq (Toshkent vaqti) + manba tekshiruvi.  node --test tests/closingCountdown.test.mjs */
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
after(() => server.close());
const { msUntilClose, closingCountdown, formatCountdown, isOpenNow } = await server.ssrLoadModule('/src/lib/workHours.js');

// Toshkent = UTC+5 (DST yo'q). T('22:00:00') → shu Toshkent vaqti uchun Date
const T = (hms, ms = 0) => {
  const [h, m, s] = hms.split(':').map(Number);
  return new Date(Date.UTC(2026, 11, 21, h - 5, m, s, ms));
};
const R = { openTime: '09:00', closeTime: '22:00' };

test('formatCountdown: faqat MM:SS (soat yo\'q)', () => {
  assert.equal(formatCountdown(3599_000), '59:59');
  assert.equal(formatCountdown(3599_999), '59:59');
  assert.equal(formatCountdown(61_000), '01:01');
  assert.equal(formatCountdown(999), '00:00');
  assert.equal(formatCountdown(0), '00:00');
});

test('60 daqiqadan ko\'p qolsa — taymer YO\'Q', () => {
  assert.equal(closingCountdown(R, T('20:59:59')), null);
  assert.equal(closingCountdown(R, T('12:00:00')), null);
  assert.equal(closingCountdown(R, T('21:00:00')) , null, 'aynan 60:00 — hali ko\'rinmaydi (chegara 59:59 dan boshlanadi)');
});

test('60 daqiqadan kam qolsa — 59:59 dan boshlanadi va har sekund kamayadi', () => {
  assert.equal(closingCountdown(R, T('21:00:00', 1)).label, '59:59');
  assert.equal(closingCountdown(R, T('21:00:01', 10)).label, '59:58');
  assert.equal(closingCountdown(R, T('21:30:00')).label, '30:00');
  assert.equal(closingCountdown(R, T('21:59:59')).label, '00:01');
  assert.equal(closingCountdown(R, T('21:59:59', 500)).label, '00:00');
});

test('yopilish daqiqasida: taymer yo\'q va restoran YOPIQ', () => {
  assert.equal(isOpenNow(R, T('21:59:59', 999)), true);
  assert.equal(closingCountdown(R, T('22:00:00')), null);
  assert.equal(isOpenNow(R, T('22:00:00')), false);
  assert.equal(msUntilClose(R, T('23:00:00')), null, 'yopiq restoranda null');
  assert.equal(msUntilClose(R, T('08:59:59')), null);
});

test('yarim tundan oshgan jadval: aniq chegaralar', () => {
  const N = { openTime: '22:00', closeTime: '02:00' };
  assert.equal(closingCountdown(N, T('01:00:00')), null, '60:00 qolgan');
  assert.equal(closingCountdown(N, T('01:00:01')).label, '59:59');
  assert.equal(closingCountdown(N, T('01:59:59')).label, '00:01');
  assert.equal(closingCountdown(N, T('02:00:00')), null);
  assert.equal(msUntilClose(N, T('23:00:00')), 3 * 3600_000);
});

test('24 soat / vaqt belgilanmagan / ish kuni emas — taymer yo\'q', () => {
  assert.equal(msUntilClose({ openTime: '00:00', closeTime: '00:00' }, T('12:00:00')), null);
  assert.equal(msUntilClose({}, T('12:00:00')), null);
  // 2026-12-21 — dushanba (Toshkent)
  assert.equal(closingCountdown({ ...R, workingDays: ['mon'] }, T('21:30:00')).label, '30:00', 'ish kuni — taymer bor');
  assert.equal(closingCountdown({ ...R, workingDays: ['tue'] }, T('21:30:00')), null, 'bugun dam olish kuni — taymer yo\'q');
});

test('manba: karta soat/MM:SS, serverNow, sekundlik tik, 4 qator tuzilmasi', () => {
  const rd = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  const card = rd('src/components/RestaurantCard.jsx');
  assert.match(card, /useClosingCountdown\(r, open\)/);
  assert.match(card, /serverNow\(\)/);
  assert.match(card, /role="timer"/);
  assert.match(card, /t\('closingIn'\)/);
  assert.match(card, /toggleFavorite\('restaurant'/);
  assert.doesNotMatch(card, /<button\s+\/\/ preview/, 'karta ildizi button emas (ichida ❤️ button bor)');
  const hook = rd('src/hooks/useClosingCountdown.js');
  assert.match(hook, /useClockTick\(Boolean\(cd\)\)/);
  const os = rd('src/hooks/useOpenStatus.js');
  assert.match(os, /subscribeSecond/);
  const css = rd('src/components/cards/RestaurantCard.css');
  assert.match(css, /\.rcard__closing[\s\S]*?color: #E5322D/);
  assert.match(css, /tabular-nums/);
  assert.match(css, /\.rcard__banner \{ height: 170px/);
  assert.match(css, /border-radius: 20px/);
  const tr = rd('src/i18n/translations.js');
  assert.equal((tr.match(/closingIn:/g) || []).length, 3, '3 tilda ham closingIn bor');
});
