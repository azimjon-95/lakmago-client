import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  PULL_SLOP, PULL_THRESHOLD, PULL_MAX, resistPull, pullFromDelta, tickIndex, releaseAction, canStartPull, lockAxis,
} from '../src/lib/pullToGallery.js';

test('rezina: monoton o\'sadi, PULL_MAX dan oshmaydi, boshida deyarli 1:1', () => {
  let prev = -1;
  for (let d = 0; d <= 600; d += 10) { const v = resistPull(d); assert.ok(v >= prev); assert.ok(v <= PULL_MAX); prev = v; }
  assert.ok(Math.abs(resistPull(5) - 5) < 0.5);
  assert.equal(resistPull(-20), 0);
});

test('sakramaydi: slop ichida tortish 0; keyin 0 dan boshlanadi', () => {
  assert.equal(pullFromDelta(0).pull, 0);
  assert.equal(pullFromDelta(PULL_SLOP).pull, 0);
  assert.ok(pullFromDelta(PULL_SLOP + 1).pull > 0 && pullFromDelta(PULL_SLOP + 1).pull < 2);
});

test('sal tortilsa — orqaga, ko\'proq tortilsa — galereya', () => {
  assert.equal(releaseAction(pullFromDelta(PULL_SLOP + 40).pull), 'back');
  assert.equal(pullFromDelta(PULL_SLOP + 40).ready, false);
  const far = pullFromDelta(PULL_SLOP + 200);
  assert.equal(far.ready, true);
  assert.equal(releaseAction(far.pull), 'open');
  assert.ok(far.pull >= PULL_THRESHOLD && far.pull <= PULL_MAX);
});

test('tebranish bosqichlari: oldinga yurganda indeks o\'sadi', () => {
  assert.equal(tickIndex(0), 0);
  assert.ok(tickIndex(60) > tickIndex(20));
});

test('boshlash sharti: tepada, bitta barmoq, galereya bor va yopiq', () => {
  const ok = { scrollY: 0, touches: 1, hasGallery: true, galleryOpen: false };
  assert.equal(canStartPull(ok), true);
  assert.equal(canStartPull({ ...ok, scrollY: 80 }), false);
  assert.equal(canStartPull({ ...ok, touches: 2 }), false);
  assert.equal(canStartPull({ ...ok, hasGallery: false }), false);
  assert.equal(canStartPull({ ...ok, galleryOpen: true }), false);
});

test('yo\'nalish: gorizontal surish (slayder) tortish hisoblanmaydi', () => {
  assert.equal(lockAxis(2, 3), null);
  assert.equal(lockAxis(40, 8), 'x');
  assert.equal(lockAxis(5, 30), 'v');
});

test('ulanish: hero hook ishlatadi, slayder controlRef beradi, galereya ochiq bo\'lsa o\'chiq', () => {
  const hero = readFileSync(new URL('../src/components/RestaurantPage/RestaurantHeader.jsx', import.meta.url), 'utf8');
  const slider = readFileSync(new URL('../src/components/RestaurantPage/RestaurantCoverSlider.jsx', import.meta.url), 'utf8');
  assert.ok(hero.includes('usePullToGallery(heroRef'));
  assert.ok(hero.includes('disabled: Boolean(gallery)'));
  assert.ok(hero.includes('controlRef={coverControl}'));
  assert.ok(slider.includes('controlRef.current = n > 0 && onOpen'));
});
