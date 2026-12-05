import assert from 'node:assert/strict';
import fs from 'node:fs';
import { isNewYearSeason } from '../src/lib/newYear.js';
assert.equal(isNewYearSeason(new Date(2026, 11, 5)), true);
assert.equal(isNewYearSeason(new Date(2026, 11, 31)), true);
assert.equal(isNewYearSeason(new Date(2027, 0, 15)), true);
assert.equal(isNewYearSeason(new Date(2027, 0, 16)), false);
assert.equal(isNewYearSeason(new Date(2026, 10, 30)), false);
assert.equal(isNewYearSeason(new Date(2026, 5, 1)), false);
const css = fs.readFileSync('src/pages/Home/Home.css', 'utf8');
assert.match(css, /\.app-shell\.home--newyear::after \{[^}]*position: fixed; inset: 0; z-index: -1[^}]*newyear-bg\.webp[^}]*center top \/ cover no-repeat/);
assert.match(css, /\.app-shell\.home--newyear \{ background: transparent; \}/);
assert.ok(fs.existsSync('src/assets/newyear-bg.webp'));
assert.ok(fs.statSync('src/assets/newyear-bg.webp').size < 400 * 1024, 'rasm engil');
const hp = fs.readFileSync('src/pages/Home/HomePage.jsx', 'utf8');
assert.match(hp, /home--newyear/); assert.match(hp, /lightStatusBarIcons/); assert.ok(!/is-top/.test(hp));
const tgs = fs.readFileSync('src/lib/telegram.js', 'utf8');
assert.match(tgs, /headerOverride \|\| surfaceColor/);                 // override bo'lim rangidan ustun
assert.match(tgs, /tg\.setHeaderColor\?\.\(headerOverride \|\| color\)/);  // qayta qo'llashda (activated/bo'lim) ham saqlanadi
assert.match(tgs, /restoreTelegramHeaderTone\(\) \{ headerOverride = null/);
console.log("newYear: HAMMASI O'TDI");
