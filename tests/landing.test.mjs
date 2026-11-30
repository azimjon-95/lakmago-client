// Landing: lug'at kalitlari uz/ru bir xil, config'da soxta qiymat yo'q.  Ishga tushirish: node tests/landing.test.mjs
import assert from 'node:assert/strict';
import { TEXT } from '../src/pages/Landing/landingText.js';

const uz = Object.keys(TEXT.uz).sort();
const ru = Object.keys(TEXT.ru).sort();
assert.deepEqual(uz, ru, 'uz va ru kalitlari bir xil bo‘lishi shart');
for (const lang of ['uz', 'ru']) {
  for (const [k, v] of Object.entries(TEXT[lang])) {
    assert.ok(typeof v === 'string' && v.trim(), `${lang}.${k} bo‘sh`);
  }
}

// config: env bo'lmaganda hamma narsa bo'sh (taxminiy havola/statistika/sharh yo'q)
globalThis.__env = {};
const { readFileSync } = await import('node:fs');
const src = readFileSync(new URL('../src/config/landing.js', import.meta.url), 'utf8');
assert.match(src, /stats: \[\]/, 'stats bo‘sh bo‘lishi kerak');
assert.match(src, /reviews: \[\]/, 'reviews bo‘sh bo‘lishi kerak');
assert.ok(!/https?:\/\/(apps\.apple|play\.google)[^'\s]*\.\.\./.test(src.replace(/\/\/.*$/gm, '')), 'do‘kon havolasi kodga yozilmagan');

console.log(`landing: ${uz.length} kalit (uz=ru) OK`);
