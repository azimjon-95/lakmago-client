/* Ilova tomonidan API tezligi (src/lib/apiPerf.js) — npm run test:api-perf */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SLOW_MS, _perfQueue, _resetPerf, flushApiPerf, recordApiTiming, setPerfSender, shouldKeep } from '../src/lib/apiPerf.js';

test('qaysi o‘lchov saqlanadi: sekin va xato — doim, qolgani namuna', () => {
  assert.equal(shouldKeep({ ms: SLOW_MS, status: 200, ok: true }, () => 0.99), true);
  assert.equal(shouldKeep({ ms: 50, status: 500, ok: false }, () => 0.99), true);
  assert.equal(shouldKeep({ ms: 50, status: 0, ok: false }, () => 0.99), true);
  assert.equal(shouldKeep({ ms: 50, status: 200, ok: true }, () => 0.99), false);
  assert.equal(shouldKeep({ ms: 50, status: 200, ok: true }, () => 0.1), true);
  assert.equal(shouldKeep({ ms: NaN, status: 200 }), false);
});

test('navbat: so‘rov parametrlari kesiladi, o‘zini o‘lchamaydi, ≤50', async () => {
  _resetPerf();
  const sent = [];
  setPerfSender(async (items) => { sent.push(items); });
  assert.equal(recordApiTiming({ path: '/restaurants?district=chust&q=palov', ms: 2000, status: 200 }), true);
  assert.equal(_perfQueue()[0].path, '/restaurants');
  assert.equal(recordApiTiming({ path: '/v1/app/perf', ms: 5000, status: 200 }), false);
  assert.equal(recordApiTiming({ path: 'https://evil', ms: 5000 }), false);
  for (let i = 0; i < 70; i++) recordApiTiming({ path: `/x/${i}`, ms: 3000, status: 200 });
  assert.equal(_perfQueue().length, 50);
  assert.equal(await flushApiPerf(), 50);
  assert.equal(sent[0].length, 50);
  assert.equal(_perfQueue().length, 0);
  _resetPerf();
});

test('yuborish xatosi ilovani to‘xtatmaydi', async () => {
  _resetPerf();
  setPerfSender(async () => { throw new Error('offline'); });
  recordApiTiming({ path: '/a', ms: 2000, status: 200 });
  assert.equal(await flushApiPerf(), 1);
  _resetPerf();
});

test('ulanish: apiFetch har javobni o‘lchaydi (muvaffaqiyat va tarmoq xatosi)', () => {
  const src = readFileSync(new URL('../src/api/index.js', import.meta.url), 'utf8');
  assert.match(src, /recordApiTiming\(\{ path, method, ms: performance\.now\(\) - t0, status: res\.status, ok: res\.ok \}\)/);
  assert.match(src, /status: 0, ok: false/);
  assert.match(src, /\/v1\/app\/perf/);
});
