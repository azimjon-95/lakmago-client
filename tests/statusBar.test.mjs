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
  assert.match(css, /\.rp-hero \{[^}]*height: calc\(var\(--rp-hero-h\) \+ var\(--tg-top-offset, 0px\)(?: \+ var\(--rp-pull, 0px\))?\)/);
  assert.match(css, /\.rp-hbtn--back \{[^}]*top: calc\(var\(--tg-top-offset, 0px\)/);
});

test('status bar: Capacitor yadrosidagi SystemBars (yangi native plagin yo‘q), muqova ko‘rinmasa oq fon + qora ikonka', () => {
  const sb = fs.readFileSync(new URL('../src/lib/statusBar.js', import.meta.url), 'utf8');
  assert.match(sb, /from '@capacitor\/core'/);
  assert.ok(sb.includes('SystemBars.setStyle') && sb.includes('SystemBarsStyle.Dark') && sb.includes('SystemBarsStyle.Default'));
  assert.ok(!sb.includes('@capacitor/status-bar'));
  const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.ok(!pkg.dependencies['@capacitor/status-bar'], 'qo‘shimcha native plagin yo‘q');
  const jsx = fs.readFileSync(new URL('../src/components/RestaurantPage/RestaurantHeader.jsx', import.meta.url), 'utf8');
  assert.ok(jsx.includes('rp-statusfill') && jsx.includes('setSolid') && /\(solid \? undefined : lightStatusBarIcons\(\)\)/.test(jsx));
  const css = fs.readFileSync(new URL('../src/components/RestaurantPage/RestaurantHeader.css', import.meta.url), 'utf8');
  assert.match(css, /\.rp-statusfill \{[^}]*position: fixed[^}]*height: var\(--tg-top-offset, 0px\)/);
  assert.match(css, /\.rp-chips \{\s*position: sticky; top: var\(--tg-top-offset, 0px\)/);
  assert.match(css, /\.rp-hbtn \{\s*position: relative; width: 44px; height: 44px/);
});

test('Android: Capacitor SystemBars --safe-area-inset-top ham hisobga olinadi (max, ikki marta qo‘shilmaydi)', () => {
  const th = fs.readFileSync(new URL('../src/styles/theme.css', import.meta.url), 'utf8');
  assert.match(th, /max\(env\(safe-area-inset-top, 0px\), var\(--safe-area-inset-top, 0px\), var\(--tg-safe-top, 0px\)\)/);
});

test('muqova yuqorisini oq .app-shell::before qatlami YOPMAYDI; Telegram tepa qismi to‘q ↔ oq almashadi', () => {
  const th = fs.readFileSync(new URL('../src/styles/theme.css', import.meta.url), 'utf8');
  assert.match(th, /\.restaurant\.app-shell::before \{ display: none; \}/);
  const sb = fs.readFileSync(new URL('../src/lib/statusBar.js', import.meta.url), 'utf8');
  assert.ok(sb.includes("tg('setTelegramHeaderTone')") && sb.includes("tg('restoreTelegramHeaderTone')"));
  const tg = fs.readFileSync(new URL('../src/lib/telegram.js', import.meta.url), 'utf8');
  assert.match(tg, /export function restoreTelegramHeaderTone\(\) \{ headerOverride = null; applyHeader\(\); \}/);
});
