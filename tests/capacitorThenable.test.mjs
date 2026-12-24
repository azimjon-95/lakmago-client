/*
 * Capacitor plagini async funksiyadan yalang'och qaytarilmasin: proxy'da `then` bor, `await` osilib qoladi
 * (2026-12: shu sabab push tokeni va jim yangilanish native ilovada umuman ishlamagan).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = (p) => readFileSync(new URL(`../src/lib/${p}`, import.meta.url), 'utf8');

for (const [file, bare] of [['promoPush.js', /return PN;/], ['liveUpdate.js', /return plugin;/]]) {
  test(`${file}: plagin qutida qaytariladi`, () => {
    assert.doesNotMatch(src(file), bare);
    assert.doesNotMatch(src(file), /const (P|U) = await (plugin|updater)\(\)/);
  });
}
