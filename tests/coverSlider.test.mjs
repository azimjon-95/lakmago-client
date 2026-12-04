import assert from 'node:assert/strict';
import fs from 'node:fs';
import { normalizeCoverUrls, optimizeCoverUrl, nextCoverIndex, coverIndexFromScroll, MAX_COVER_IMAGES } from '../src/lib/coverImages.js';

assert.deepEqual(normalizeCoverUrls(undefined), []);
assert.deepEqual(normalizeCoverUrls('x'), []);
assert.deepEqual(normalizeCoverUrls([null, 5, 'http://a/b.jpg', ' https://a/1.jpg ', 'https://a/1.jpg']), ['https://a/1.jpg']);
assert.equal(normalizeCoverUrls(Array.from({ length: 9 }, (_, i) => `https://a/${i}.jpg`)).length, MAX_COVER_IMAGES);
assert.equal(optimizeCoverUrl('https://res.cloudinary.com/x/image/upload/v1/a.jpg'), 'https://res.cloudinary.com/x/image/upload/f_auto,q_auto,w_1200,c_limit/v1/a.jpg');
assert.equal(optimizeCoverUrl('https://other/a.jpg'), 'https://other/a.jpg');
assert.equal(optimizeCoverUrl(undefined), undefined);
assert.equal(nextCoverIndex(2, 3), 0);
assert.equal(nextCoverIndex(0, 0), 0);
assert.equal(coverIndexFromScroll(800, 400, 3), 2);
assert.equal(coverIndexFromScroll(5000, 400, 3), 2);
assert.equal(coverIndexFromScroll(0, 0, 3), 0);

// Ulash: banner (fallback) ostida, slayder ustida; xato rasm tashlanadi
const hdr = fs.readFileSync('src/components/RestaurantPage/RestaurantHeader.jsx', 'utf8');
assert.ok(hdr.indexOf('<RestaurantBanner') < hdr.indexOf('<RestaurantCoverSlider'), 'slayder bannerdan keyin (ustida)');
assert.match(hdr, /restaurant\.coverImages/);
const cmp = fs.readFileSync('src/components/RestaurantPage/RestaurantCoverSlider.jsx', 'utf8');
assert.match(cmp, /onError=/); assert.match(cmp, /if \(n === 0\) return null/); assert.match(cmp, /prefers-reduced-motion/);

// Qotib turuvchi muqova + varaq ustiga chiqishi + galereya
const css = fs.readFileSync('src/components/RestaurantPage/RestaurantHeader.css', 'utf8');
assert.match(css, /\.rp-hero \{[^}]*position: sticky; top: 0; z-index: 0/);
assert.match(css, /\.rp-sheet \{[^}]*z-index: 1/);
assert.match(fs.readFileSync('src/pages/Restaurant/Restaurant.css', 'utf8'), /\.rest-content \{[^}]*z-index: 1; background/);
assert.match(hdr, /RestaurantCoverGallery/); assert.match(hdr, /rp-sheet/);
assert.match(cmp, /onOpen\(active, slides\)/); assert.match(cmp, /> 8/);
const gal = fs.readFileSync('src/components/RestaurantPage/RestaurantCoverGallery.jsx', 'utf8');
assert.match(gal, /createPortal/); assert.match(gal, /useModalBackClose/); assert.match(gal, /Escape/); assert.match(gal, /onError/);
assert.ok(!/is-solid/.test(css), 'muqova oqarmaydi');
assert.ok(!/is-solid/.test(hdr));
assert.match(hdr, /setSolid\(sheetTop <= 18\)/);
assert.match(css, /\.rp-statusfill \{[^}]*background: transparent/);
assert.match(css, /\.restaurant \.mds-slide \{[^}]*var\(--rp-accent-deep\)[^}]*var\(--rp-accent-dark\)/);
console.log("coverSlider: HAMMASI O'TDI");
