import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
const rd = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
for (const f of ['go', 'market']) for (const e of ['mp4', 'webm']) {
  const p = new URL(`../public/splash-${f}.${e}`, import.meta.url);
  assert.ok(existsSync(p) && statSync(p).size > 100000 && statSync(p).size < 2e6, `splash-${f}.${e} bor va yengil`);
}
const js = rd('src/components/Splash/Splash.jsx');
assert.match(js, /splashVariant/); assert.match(js, /VIDEO_SOURCES\[variant\]/);
assert.match(js, /\bmuted\b/);
assert.match(js, /pathname\.startsWith\('\/market'\)/);
const css = rd('src/components/Splash/Splash.css');
assert.match(css, /\.splash--go \{ background-color: #07303e/); assert.match(css, /\.splash--market \{ background-color: #1d4931/);
const html = rd('index.html');
assert.match(html, /boot-market/); assert.match(html, /lokma_last_home_v1/);
console.log('splashVideos OK');
