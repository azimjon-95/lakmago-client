/* Android: qishki fon tizim panellari ostigacha (oyna foni). node --test tests/edgeColors.test.mjs */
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

test('JS: faqat Android, xato jim yutiladi, qish rasmi ranglari Home bilan mos', () => {
  const e = src('src/lib/edgeColors.js');
  assert.match(e, /getPlatform\(\) === 'android'/);
  assert.match(e, /\.catch\(\(\) => \{\}\)/);
  assert.match(e, /NY_EDGE_TOP = '#374E61'/);
  assert.match(e, /NY_EDGE_BOTTOM = '#9FC9F9'/);
  assert.match(src('src/pages/Home/Home.css'), /html\.ny-bg \{ background: #9fc9f9; \}/);
});

test('HomePage: fon chetlari qish faslida bo‘yaladi va sahifadan chiqilganda tiklanadi', () => {
  const h = src('src/pages/Home/HomePage.jsx');
  assert.match(h, /const unpaint = paintWindowEdges\(NY_EDGE_TOP, NY_EDGE_BOTTOM\);/);
  assert.match(h, /classList\.remove\('ny-bg'\); unpaint\(\);/);
});
