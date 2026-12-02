/*
 * Ilova ikonkasi — server qarori + zaxiralar (src/lib/appIconPolicy.js). npm run test:icons
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CACHE_MAX_AGE_MS, ICON_CACHE_KEY, REFETCH_MS, normalizeIconResponse, pickIconTheme, readIconCache, shouldFetch, supportedParam, writeIconCache,
} from '../src/lib/appIconPolicy.js';
import { ICON_THEMES } from '../src/lib/appIconSchedule.js';

const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; };
const at = (iso) => new Date(`${iso}T07:00:00Z`);

test('server javobi tekshiriladi: faqat ilova biladigan ikonka', () => {
  assert.deepEqual(normalizeIconResponse({ success: true, data: { theme: 'summer', version: 3, reason: 'season' } }), { theme: 'summer', version: 3, reason: 'season' });
  assert.equal(normalizeIconResponse({ data: { theme: 'navruz' } }), null);     // build'da yo'q
  assert.equal(normalizeIconResponse({ data: { theme: '../x' } }), null);
  assert.equal(normalizeIconResponse(null), null);
  assert.equal(normalizeIconResponse('summer'), null);
  assert.equal(normalizeIconResponse({ theme: 'default' }).theme, 'default'); // data o'ramisiz ham
});

test('supported — native ro‘yxat bilan bir xil', () => {
  assert.equal(supportedParam(), ICON_THEMES.join(','));
});

test('qachon serverdan so‘raladi', () => {
  const now = 1_000_000_000;
  assert.equal(shouldFetch(null, { now }), true);
  assert.equal(shouldFetch({ at: now - 1000 }, { now }), false);
  assert.equal(shouldFetch({ at: now - 1000 }, { now, force: true }), true);   // ilova ochilishi — doim
  assert.equal(shouldFetch({ at: now - REFETCH_MS }, { now }), true);
});

test('tanlov: server → kesh (24 soat) → taqvim', () => {
  const now = at('2026-07-10').getTime();
  assert.deepEqual(pickIconTheme({ remote: { theme: 'newyear' }, cache: { theme: 'spring', at: now }, now }), { theme: 'newyear', source: 'server' });
  assert.deepEqual(pickIconTheme({ remote: null, cache: { theme: 'ramadan', at: now - 1000 }, now }), { theme: 'ramadan', source: 'cache' });
  assert.deepEqual(pickIconTheme({ remote: null, cache: { theme: 'ramadan', at: now - CACHE_MAX_AGE_MS }, now }), { theme: 'summer', source: 'calendar' });
  assert.deepEqual(pickIconTheme({ now }), { theme: 'summer', source: 'calendar' });
});

test('kesh: yozish/o‘qish, buzuq va noma‘lum mavzu — null', () => {
  const s = mem();
  writeIconCache({ theme: 'autumn', version: 2 }, 5, s);
  assert.deepEqual(readIconCache(s), { theme: 'autumn', version: 2, at: 5 });
  s.setItem(ICON_CACHE_KEY, '{buzuq'); assert.equal(readIconCache(s), null);
  s.setItem(ICON_CACHE_KEY, JSON.stringify({ theme: 'hack', at: 1 })); assert.equal(readIconCache(s), null);
  assert.equal(readIconCache({ getItem() { throw new Error('blocked'); } }), null);
});

test('ulanish: ilova ochilganda majburiy so‘rov, qaytganda — oraliq bilan; xato — jim', () => {
  const src = readFileSync(new URL('../src/lib/appIcon.js', import.meta.url), 'utf8');
  assert.match(src, /syncAppIcon\(\{ force: true \}\)/);
  assert.match(src, /api\.getAppIcon\(supportedParam\(\)\)/);
  assert.match(src, /catch \{ \/\* oflayn/);
  assert.match(src, /registerPlugin\('AppIcon'\)/);
});
