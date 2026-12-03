/*
 * Status bar ikonkalari (lib/statusBar.js) + restoran muqovasi.
 *   node --test tests/statusBar.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const { lightStatusBarIcons, _setStyleForTest } = await import('../src/lib/statusBar.js');

test('veb/Telegram: hech narsa qilmaydi, xato bermaydi', async () => {
  assert.equal(await _setStyleForTest('DARK'), false);
  const restore = lightStatusBarIcons();
  assert.equal(typeof restore, 'function');
  assert.doesNotThrow(() => restore());
});

test('muqova: 3 nuqta tugmasi yo‘q, orqaga va sevimli bor, status bar ulangan', () => {
  const src = fs.readFileSync(new URL('../src/components/RestaurantPage/RestaurantHeader.jsx', import.meta.url), 'utf8');
  assert.ok(!/IcoDots|onMore|moreLabel/.test(src), '3 nuqta qoldig‘i yo‘q');
  assert.ok(src.includes('rp-hbtn--back') && src.includes('onFav'));
  assert.ok(src.includes('lightStatusBarIcons'));
  const page = fs.readFileSync(new URL('../src/pages/Restaurant/RestaurantPage.jsx', import.meta.url), 'utf8');
  assert.ok(!/onMore|moreLabel/.test(page));
});

test('muqova status bar ostidan boshlanadi (yuqori padding yo‘q), tugmalar Telegram tugmalari ostida', () => {
  const css = fs.readFileSync(new URL('../src/components/RestaurantPage/RestaurantHeader.css', import.meta.url), 'utf8');
  assert.match(css, /\.restaurant\.app-shell \{ padding-top: 0; \}/);
  assert.match(css, /\.rp-hero \{[^}]*height: calc\(var\(--rp-hero-h\) \+ var\(--tg-top-offset, 0px\)\)/);
  assert.match(css, /\.rp-hbtn--back \{[^}]*top: calc\(var\(--tg-top-offset, 0px\)/);
});
