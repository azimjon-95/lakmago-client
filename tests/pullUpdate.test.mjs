import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isNewer, parseIndex } from '../src/lib/pullUpdate.js';

const html = (h) => `<html><head><script>var a='<script src="x">'</script><script type="module" crossorigin src="/assets/index-${h}.js"></script><link rel="modulepreload" href="/assets/vendor-1.js"><link rel="stylesheet" crossorigin href="/assets/index-${h}.css"></head></html>`;
test('parseIndex: asosiy JS va fayllar', () => {
  const r = parseIndex(html('aB_1'));
  assert.equal(r.main, '/assets/index-aB_1.js');
  assert.deepEqual(r.assets, ['/assets/index-aB_1.js', '/assets/vendor-1.js', '/assets/index-aB_1.css']);
  assert.equal(parseIndex('<html></html>'), null);
  assert.equal(parseIndex(null), null);
  assert.equal(parseIndex('<script type="module" src="https://yomon.uz/assets/x.js"></script>'), null);
});
test('isNewer: faqat haqiqiy yangi versiya, bir martadan', () => {
  const next = { main: '/assets/index-b.js' };
  assert.equal(isNewer({ next, currentMain: '/assets/index-a.js', tried: null }), true);
  assert.equal(isNewer({ next, currentMain: '/assets/index-b.js', tried: null }), false);
  assert.equal(isNewer({ next, currentMain: '/assets/index-a.js', tried: next.main }), false);
  assert.equal(isNewer({ next, currentMain: '/src/main.jsx', tried: null }), false);
  assert.equal(isNewer({ next: null, currentMain: '/assets/index-a.js' }), false);
});
test('index.html va overlay pardasi bir xil rang, belgi kaliti bir xil', () => {
  const idx = readFileSync('index.html', 'utf8').replace(/,\s*/g, ','); const css = readFileSync('src/components/PullToRefresh/PullToRefresh.css', 'utf8').replace(/,\s*/g, ',');
  for (const s of [idx, css]) assert.ok(s.includes('linear-gradient(to bottom,#04122e,#0a2c66 45%,#1c5fa8)'));
  assert.ok(idx.includes("'lokma_just_updated_v1'") && readFileSync('src/lib/pullUpdate.js', 'utf8').includes("'lokma_just_updated_v1'"));
});
