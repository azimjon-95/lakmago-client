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
assert.match(css, /\.home--newyear \{[^}]*newyear-header\.webp/);
assert.ok(fs.existsSync('src/assets/newyear-header.webp'));
assert.ok(fs.statSync('src/assets/newyear-header.webp').size < 300 * 1024, 'rasm engil');
// layout o'zgarmaydi: .home--newyear da padding/margin/height o'zgartirilmaydi
const blk = css.match(/\.home--newyear \{[^}]*\}/)[0];
assert.ok(!/padding|margin|(?<!-)height:|min-height/.test(blk.replace(/--ny-h[^;]*;/, '').replace(/\/ 100% var\(--ny-h\)/g, '')), 'joy egallamaydi');
assert.match(fs.readFileSync('src/pages/Home/HomePage.jsx', 'utf8'), /home--newyear/);
console.log("newYear: HAMMASI O'TDI");
