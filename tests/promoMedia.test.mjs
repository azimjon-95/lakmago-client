/* "Rasm + matn + tugma" (template=media) reklama kartasi. `node --test tests/promoMedia.test.mjs` */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const { PromoCard, PROMO_TEMPLATES } = await server.ssrLoadModule('/src/components/PromoModals/PromoCard.jsx');
test.after(() => server.close());
const html = (promo, props = {}) => renderToString(React.createElement(PromoCard, { promo, onClose() {}, ...props }));
const base = { template: 'media', title: 'Mazali *kalendar*', body: 'Har kuni chegirma', imageUrl: 'https://x.test/a.jpg', link: '/market' };
const count = (s, re) => (s.match(re) || []).length;

test('media shabloni ro‘yxatda; rasm tepada, sarlavha va matn pastda', () => {
  assert.ok(PROMO_TEMPLATES.includes('media'));
  const h = html({ ...base, buttons: [{ label: 'Ko‘rish', link: '/market' }] });
  assert.ok(h.includes('pm-t-media') && h.includes('pm-md-pic') && h.includes('pm-md-title') && h.includes('pm-md-text'));
  assert.ok(h.indexOf('pm-md-pic') < h.indexOf('pm-md-title') && h.indexOf('pm-md-title') < h.indexOf('pm-md-btns'));
  assert.ok(h.includes('pm-acc'), '*urg‘u* ishlaydi');
});

test('1 tugma — asosiy; 2 tugma — yonma-yon (bir xil sinf, birinchisi asosiy, ikkinchisi yumshoq)', () => {
  const one = html({ ...base, buttons: [{ label: 'A', link: '/a' }] });
  assert.equal(count(one, /class="pm-md-btn /g), 1);
  assert.ok(one.includes('data-n="1"'));
  const two = html({ ...base, buttons: [{ label: 'A', link: '/a' }, { label: 'B', link: '/b' }, { label: 'C', link: '/c' }] });
  assert.equal(count(two, /class="pm-md-btn /g), 2, 'ko‘pi bilan 2 ta');
  assert.ok(two.includes('pm-md-btn--primary') && two.includes('pm-md-btn--soft') && two.includes('data-n="2"'));
});

test('tugma kiritilmagan: havola bo‘lsa bitta asosiy tugma (pastki yozuv nomi), bo‘lmasa tugmasiz', () => {
  const fb = html({ ...base, footer: 'Batafsil', buttons: [] });
  assert.equal(count(fb, /class="pm-md-btn /g), 1);
  assert.ok(fb.includes('Batafsil'));
  const none = html({ ...base, link: '', buttons: [] });
  assert.equal(count(none, /class="pm-md-btn /g), 0);
});

test('CSS: yonma-yon bir xil o‘lcham, uzun matn o‘raladi, X tugmasi rasm ustida', () => {
  const css = readFileSync(new URL('../src/components/PromoModals/PromoCard.css', import.meta.url), 'utf8');
  assert.ok(/\.pm-md-btns \{[^}]*display: flex/.test(css));
  assert.ok(/\.pm-md-btn \{[^}]*flex: 1 1 0[^}]*min-height: calc\(11\.4 \* var\(--cq\)\)/.test(css), 'ikkala tugma teng');
  assert.ok(/text-wrap: balance/.test(css) && /overflow-wrap: anywhere/.test(css));
  assert.ok(css.includes('.pm-t-media .pm-close'));
});

test('CSS: rasm kesilmaydi, banner chetlarga yopishgan va rasm ustiga ozgina chiqadi', () => {
  const css = readFileSync(new URL('../src/components/PromoModals/PromoCard.css', import.meta.url), 'utf8');
  assert.ok(/\.pm-md-pic img \{[^}]*width: 100%[^}]*height: auto/.test(css), 'rasm nisbati saqlanadi');
  assert.ok(/\.pm-md-body \{[^}]*margin-top: calc\(-\d+ \* var\(--cq\)\)[^}]*border-radius: calc\(\d+ \* var\(--cq\)\) calc\(\d+ \* var\(--cq\)\) 0 0/.test(css), 'banner yopishgan, tepa burchaklari yumaloq');
  assert.ok(!/\.pm-md-body \{[^}]*margin: [^;]*3 \* var\(--cq\)/.test(css), 'yon/past bo‘shliq yo‘q');
});

test('media har doim pastki varaq: chetlarga tegadi, ~52dvh+', () => {
  const jsx = readFileSync(new URL('../src/components/PromoModals/PromoModals.jsx', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../src/components/PromoModals/PromoModals.css', import.meta.url), 'utf8');
  assert.ok(/promo\.template === 'media' \? 'sheet'/.test(jsx));
  assert.ok(/\.pmx--sheet\.pmx--tpl-media \.pmx-stage \{[^}]*width: min\(100vw, 520px\)[^}]*min-height: min\(52vh[^}]*min-height: min\(52dvh/.test(css));
});

test('2 tugma — do‘kon nishoni uslubi (qora fon, oq yozuv); orqa fon yengil blur', () => {
  const card = readFileSync(new URL('../src/components/PromoModals/PromoCard.css', import.meta.url), 'utf8');
  const mod = readFileSync(new URL('../src/components/PromoModals/PromoModals.css', import.meta.url), 'utf8');
  assert.ok(/\.pm-md-btns\[data-n='2'\] \.pm-md-btn \{[^}]*color: #fff[^}]*background: #000/.test(card));
  assert.ok(/\.pmx--sheet\.pmx--tpl-media \.pmx-backdrop \{[^}]*\* 0\.35/.test(mod));
  assert.ok(/@keyframes pmx-bd-in-soft/.test(mod));
});

test('admin nusxasi mijoz bilan bir xil (PromoCard.css)', () => {
  const a = readFileSync(new URL('../src/components/PromoModals/PromoCard.css', import.meta.url), 'utf8');
  try {
    const b = readFileSync(new URL('../../lakmago-admin/src/pages/admin/promo/PromoCard.css', import.meta.url), 'utf8');
    assert.equal(a, b);
  } catch (e) { if (e.code !== 'ENOENT') throw e; }
});
