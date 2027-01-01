import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GUARD_SLOP, START_SLOP, THRESHOLD, hapticStep, pullAxis, resist, runRefresh } from '../src/lib/pullRefresh.js';

test('yo‘nalish: pastga — v, karusel/yuqoriga — x, kichik tegish — null', () => {
  assert.equal(pullAxis(3, 8), null);
  assert.equal(pullAxis(2, 20), 'v');
  assert.equal(pullAxis(20, 20), 'x');
  assert.equal(pullAxis(0, -20), 'x');
  assert.equal(pullAxis(0, 6, GUARD_SLOP), 'v');
});
test('qarshilik: o‘sib boradi, chegaraga real masofada yetadi', () => {
  assert.equal(resist(-5), 0);
  assert.ok(resist(50) < THRESHOLD && resist(100) > THRESHOLD && resist(5000) <= 110);
  assert.ok(START_SLOP > GUARD_SLOP);
});
test('tebranish pog‘onalari', () => assert.deepEqual([0, 0.34, 0.35, 0.7, 0.99, 1].map(hapticStep), [0, 0, 1, 2, 2, 3]));
test('runRefresh: muvaffaqiyat, xato, oflayn, vaqt tugashi', async () => {
  const o = { minMs: 1, online: () => true };
  assert.equal(await runRefresh(async () => 1, o), true);
  assert.equal(await runRefresh(async () => { throw new Error('x'); }, o), false);
  assert.equal(await runRefresh(() => { throw new Error('sync'); }, o), false);
  let called = false;
  assert.equal(await runRefresh(() => { called = true; }, { ...o, online: () => false }), false);
  assert.equal(called, false);
  assert.equal(await runRefresh(() => new Promise(() => {}), { ...o, timeoutMs: 15 }), false);
});
test('sahifa siljimaydi: kontent konteynerida transform/height/padding yo‘q, overlay portalda fixed', () => {
  const jsx = readFileSync('src/components/PullToRefresh/PullToRefresh.jsx', 'utf8');
  const css = readFileSync('src/components/PullToRefresh/PullToRefresh.css', 'utf8');
  assert.ok(jsx.includes('createPortal(') && jsx.includes('document.body,'));
  assert.ok(!/style=\{\{[^}]*(transform|height|padding|margin)/.test(jsx));
  assert.ok(!jsx.includes('location.reload'));
  assert.match(css, /\.ptr \{[^}]*position: fixed; top: 0; left: 0; width: 100%/);
});
