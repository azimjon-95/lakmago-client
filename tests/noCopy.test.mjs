/*
 * Matnni nusxalash taqiqi (lib/noCopy.js + styles/theme.css). `node --test tests/noCopy.test.mjs`
 * Brauzer o'rniga oddiy soxta hujjat (DOM'siz) — mantiq va CSS manbasi tekshiriladi.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const { installNoCopy, isEditable } = await server.ssrLoadModule('/src/lib/noCopy.js');
test.after(() => server.close());

// Soxta element: closest(selector) — selector ichida shu teg/atribut bo'lsa o'zini qaytaradi
const el = (tag, extra = {}) => {
  const e = { nodeType: 1, tagName: tag.toUpperCase(), type: extra.type || '', readOnly: false, disabled: false, ...extra };
  e.closest = (sel) => {
    const parts = sel.split(',').map((x) => x.trim());
    const ok = parts.some((p) => p.toLowerCase() === tag.toLowerCase() || (p.startsWith('[contenteditable') && e.contenteditable !== undefined && p.includes(`"${e.contenteditable}"`)));
    return ok ? e : (e.parent?.closest ? e.parent.closest(sel) : null);
  };
  return e;
};
const div = () => el('div');

function mkDoc() {
  const listeners = {};
  const doc = {
    activeElement: null,
    addEventListener: (t, fn) => { (listeners[t] ||= []).push(fn); },
    removeEventListener: (t, fn) => { listeners[t] = (listeners[t] || []).filter((x) => x !== fn); },
    _sel: { rangeCount: 1, isCollapsed: false, removed: 0, removeAllRanges() { this.removed++; } },
    getSelection() { return this._sel; },
    execCommand: (cmd) => { doc.__last = { cmd, copyAllowedDuring: fire('copy', {}).allowed }; return true; },
  };
  const fire = (type, ev) => {
    const e = { target: doc.activeElement, prevented: false, preventDefault() { this.prevented = true; }, stopPropagation() {}, clipboardData: { data: {}, setData(k, v) { this.data[k] = v; } }, ...ev };
    (listeners[type] || []).forEach((fn) => fn(e));
    return { prevented: e.prevented, allowed: !e.prevented, e };
  };
  return { doc, fire, listeners };
}

test('oddiy matn: belgilash, kontekst menyu, sudrash va nusxalash bekor qilinadi', () => {
  const { doc, fire } = mkDoc();
  installNoCopy(doc, {});
  const t = div();
  assert.equal(fire('selectstart', { target: t }).prevented, true);
  assert.equal(fire('contextmenu', { target: t }).prevented, true);
  assert.equal(fire('dragstart', { target: t }).prevented, true);
  doc.activeElement = t;
  const c = fire('copy');
  assert.equal(c.prevented, true);
  assert.equal(c.e.clipboardData.data['text/plain'], '', 'buferga bo‘sh matn yoziladi');
  assert.equal(fire('cut').prevented, true);
});

test('yozish maydoni: belgilash va o‘z yozganini nusxalash/kesish ishlaydi', () => {
  const { doc, fire } = mkDoc();
  installNoCopy(doc, {});
  const inp = el('input', { type: 'text' });
  doc.activeElement = inp;
  assert.equal(fire('selectstart', { target: inp }).prevented, false);
  assert.equal(fire('contextmenu', { target: inp }).prevented, false);
  assert.equal(fire('copy').prevented, false);
  assert.equal(fire('cut').prevented, false);
  assert.equal(isEditable(inp), true);
  assert.equal(isEditable(el('input', { type: 'checkbox' })), false, 'checkbox yozish maydoni emas');
});

test('faqat-o‘qish maydondan nusxa olib bo‘lmaydi', () => {
  const { doc, fire } = mkDoc();
  installNoCopy(doc, {});
  const ro = el('textarea', { readOnly: true });
  doc.activeElement = ro;
  assert.equal(fire('copy').prevented, true);
  assert.equal(fire('contextmenu', { target: ro }).prevented, true);
});

test('dasturiy execCommand("copy") (Nusxalash tugmasi zaxira yo‘li) ruxsat etiladi, tashqarida yo‘q', () => {
  const { doc, fire } = mkDoc();
  installNoCopy(doc, {});
  const ta = el('textarea', { readOnly: true });
  doc.activeElement = ta;
  doc.execCommand('copy');
  assert.equal(doc.__last.copyAllowedDuring, true, 'execCommand ichida ruxsat');
  assert.equal(fire('copy').prevented, true, 'undan keyin yana taqiq');
});

test('selectionchange: Android tutqichlari chiqsa belgilash olib tashlanadi; yozish maydonida tegilmaydi', () => {
  const { doc, fire } = mkDoc();
  installNoCopy(doc, {});
  doc.activeElement = div();
  fire('selectionchange');
  assert.equal(doc._sel.removed, 1);
  doc.activeElement = el('input', { type: 'search' });
  fire('selectionchange');
  assert.equal(doc._sel.removed, 1, 'input ichida belgilash saqlanadi');
});

test('o‘chirish funksiyasi hamma narsani qaytaradi', () => {
  const { doc, fire } = mkDoc();
  const off = installNoCopy(doc, {});
  off();
  assert.equal(fire('selectstart', { target: div() }).prevented, false);
});

test('CSS va ulanish: user-select none, touch-callout none, yozish maydonlari istisno, main.jsx da yoqilgan', () => {
  const rd = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  const css = rd('src/styles/theme.css');
  assert.ok(css.includes('body, body * { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }'));
  assert.ok(/input, textarea, \[contenteditable=""\][^{]*\{[^}]*user-select: text/.test(css), 'yozish maydonlari belgilanadi');
  assert.ok(rd('src/main.jsx').includes('installNoCopy();'));
  for (const f of ['src/pages/OrderTrack/OrderTrack.css', 'src/pages/Cart/CheckoutSections.css']) {
    assert.ok(!/user-select:\s*(all|text)/.test(rd(f)), `${f}: belgilanadigan qoida qolmasin`);
  }
});
