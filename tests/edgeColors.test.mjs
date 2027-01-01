/* Android EdgeColors native plagini (ilovada qoladi, hozir bosh sahifa ishlatmaydi). node --test tests/edgeColors.test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('native plagin ro‘yxatdan o‘tgan, set/reset metodlari bor, UI oqimida ishlaydi', () => {
  const j = src('android/app/src/main/java/uz/lokmago/app/EdgeColorsPlugin.java');
  assert.match(j, /@CapacitorPlugin\(name = "EdgeColors"\)/);
  assert.match(j, /public void set\(PluginCall call\)/);
  assert.match(j, /public void reset\(PluginCall call\)/);
  assert.match(j, /runOnUiThread/);
  assert.match(j, /setBackgroundDrawable\(original\)/);
  const m = src('android/app/src/main/java/uz/lokmago/app/MainActivity.java');
  const reg = m.indexOf('registerPlugin(EdgeColorsPlugin.class)');
  assert.ok(reg > 0 && reg < m.indexOf('super.onCreate(savedInstanceState)'), 'super.onCreate dan OLDIN');
});

test('bosh sahifada qishki fon yo‘q (egasi qarori, 2027-01-01) — oddiy fon', () => {
  const all = src('src/pages/Home/HomePage.jsx') + src('src/pages/Home/Home.css');
  assert.ok(!/newyear|ny-bg|nySeason|paintWindowEdges/.test(all));
});
