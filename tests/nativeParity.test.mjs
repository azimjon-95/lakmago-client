// iOS/Android ilova (WKWebView / Android WebView) va veb/Telegram BIR XIL ishlashi uchun qo'riqchi.
// Eski WebView (iOS 15, Android<105) bilmaydigan imkoniyat zaxirasiz qo'shilsa — shu test yiqiladi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../src/', import.meta.url).pathname;
function walk(d, out = []) {
  for (const n of readdirSync(d)) {
    const f = join(d, n);
    if (statSync(f).isDirectory()) walk(f, out); else out.push(f);
  }
  return out;
}
const all = walk(root);
const css = all.filter((f) => f.endsWith('.css'));
const js = all.filter((f) => /\.(js|jsx)$/.test(f));
const rel = (f) => f.slice(root.length);
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '');
const blocks = (s) => [...strip(s).matchAll(/\{([^{}]*)\}/g)].map((m) => m[1]);
const decls = (b) => b.split(';').map((x) => x.trim()).filter(Boolean).map((x) => { const i = x.indexOf(':'); return [x.slice(0, i).trim(), x.slice(i + 1).trim()]; });

test('window.open faqat openLink.js, to‘lov va landing\'da (ilovada jim bloklanadi)', () => {
  const allowed = new Set(['lib/openLink.js', 'pages/Cart/CartPage.jsx', 'pages/Landing/LandingPage.jsx', 'lib/tgLinkAuth.js']);
  const bad = js.filter((f) => /window\.open\(/.test(readFileSync(f, 'utf8')) && !allowed.has(rel(f))).map(rel);
  assert.deepEqual(bad, []);
});

test('openLink: ilova — tizim/Browser, Telegram — tg, brauzer — window.open', () => {
  const s = readFileSync(join(root, 'lib/openLink.js'), 'utf8');
  assert.ok(/isNativeApp\(\)\) return nativeOpen/.test(s));
  assert.ok(/@capacitor\/browser/.test(s) && /openTelegramLink/.test(s) && /window\.open\(url, '_blank', 'noopener'\)/.test(s));
  // Telegram SDK ilovada ham yuklanadi — qaror SDK mavjudligiga emas, muhitga qarab
  assert.ok(/function inTelegram/.test(s) && /initData/.test(s));
});

test('dvh/svh/lvh har doim vh zaxirasi bilan (iOS<15.4, Android<108)', () => {
  const bad = [];
  for (const f of css) for (const b of blocks(readFileSync(f, 'utf8'))) {
    const d = decls(b);
    d.forEach(([p, v], i) => {
      if (p.startsWith('--') || !/\d(dvh|svh|lvh)/.test(v)) return;
      const fb = v.replace(/(\d)(dvh|svh|lvh)/g, '$1vh');
      if (!d.slice(0, i).some(([p2, v2]) => p2 === p && v2 === fb)) bad.push(`${rel(f)}: ${p}: ${v}`);
    });
  }
  assert.deepEqual(bad, []);
});

test('cqw faqat --cq orqali (eski WebView\'da JS pikselda beradi)', () => {
  const bad = [];
  for (const f of css) {
    const s = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const m of s.matchAll(/[\d.]+cqw/g)) if (m[0] !== '1cqw') bad.push(`${rel(f)}: ${m[0]}`);
    if (/[\d.]+cqw/.test(s) && !/--cq: 1cqw/.test(s)) bad.push(`${rel(f)}: --cq yo‘q`);
  }
  assert.deepEqual(bad, []);
  for (const p of ['components/PromoModals/PromoCard.jsx']) {
    const j = readFileSync(join(root, p), 'utf8');
    assert.ok(/CSS\.supports\('width', '1cqw'\)/.test(j) && /setProperty\('--cq'/.test(j));
  }
});

test('color-mix zaxirasiz qolmaydi (iOS<16.2, Android<111)', () => {
  const bad = [];
  for (const f of css) for (const b of blocks(readFileSync(f, 'utf8'))) {
    const d = decls(b);
    d.forEach(([p, v], i) => {
      if (!/color-mix\(/.test(v) || p.startsWith('--')) return;
      if (!d.slice(0, i).some(([p2, v2]) => p2 === p && !/color-mix\(/.test(v2))) bad.push(`${rel(f)}: ${p}`);
    });
  }
  assert.deepEqual(bad, []);
});

test('backdrop-filter har doim -webkit- bilan (iOS 17 va past)', () => {
  const bad = [];
  for (const f of css) for (const b of blocks(readFileSync(f, 'utf8'))) {
    if (/(?<![-\w])backdrop-filter\s*:/.test(b) && !/-webkit-backdrop-filter\s*:/.test(b)) bad.push(rel(f));
  }
  assert.deepEqual(bad, []);
});

test(':has() faqat bezak joylarda (iOS<15.4, Android<105 da funksiya yo‘qolmasin)', () => {
  const ok = new Set(['styles/theme.css', 'pages/Landing/Landing.css']); // kategoriya foni, landing scroll — faqat bezak
  const bad = css.filter((f) => /:has\(/.test(readFileSync(f, 'utf8')) && !ok.has(rel(f))).map(rel);
  assert.deepEqual(bad, []);
});
