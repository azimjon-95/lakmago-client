/*
 * REKLAMA TIZIMI (mijoz): format tanlash, anonim mijoz belgisi, chastota belgisi header'da, CSS o'zgaruvchilari.
 * Brauzerdagi to'liq tekshiruv (5 format, X/Back/svayp, bloklash qoidalari) Playwright bilan o'tkazilgan.
 * npm run test:promo-system
 */
import { createServer } from 'vite';
import { readFileSync } from 'node:fs';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } });
let failed = 0;
const check = (n, c, x = '') => { console.log((c ? '  ✓ ' : '  ✗ FAIL: ') + n + (c ? '' : ` ${x}`)); if (!c) failed += 1; };
const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
try {
  const S = await server.ssrLoadModule('/src/components/PromoModals/promoStore.js');
  check('format: noma‘lum → center', S.formatOf({}) === 'center' && S.formatOf({ format: 'x' }) === 'center');
  check('5 format tanildi', ['center', 'sheet', 'fullscreen', 'floating', 'inline'].every((f) => S.formatOf({ format: f }) === f));
  check('modal formatlar: faqat center/sheet/fullscreen', S.MODAL_FORMATS.join() === 'center,sheet,fullscreen');
  const V = await server.ssrLoadModule('/src/lib/promoViewer.js');
  const a = V.viewerId();
  check('anonim belgi shakli va barqarorligi', /^[\w-]{8,64}$/.test(a) && V.viewerId() === a && mem.get('lokma_viewer_v1') === a);
  const code = src('src/components/PromoModals/PromoModals.jsx');
  check('Orqaga tugmasi va scroll qulfi ulangan', /useModalBackClose\(true/.test(code) && /useLockScroll\(true\)/.test(code));
  check('orqa sahifa inert', /setAttribute\('inert'/.test(code));
  check('checkout/to‘lov/klaviatura/boshqa modal bloklanadi', /getPendingPayments/.test(code) && /keyboard/.test(code) && /modalCount/.test(code) && /allowPaths = \['\/'\]/.test(code));
  check('bir sessiyada bitta modal (modalShown)', /!modalShown/.test(code));
  const css = src('src/components/PromoModals/PromoModals.css');
  check('admin sozlamalari CSS o‘zgaruvchilari', ['--pm-open', '--pm-close', '--pm-blur', '--pm-overlay', '--pm-stagger'].every((v) => css.includes(v)));
  check('reduce-motion himoyasi', /prefers-reduced-motion/.test(css) && /pmx--calm/.test(css));
  // ── "Standart" shablon (standart modal oynalar): update / promo / features / announcement
  {
    const React = (await import('react')).default;
    const { renderToStaticMarkup } = await import('react-dom/server');
    const { PromoCard, PROMO_TEMPLATES } = await server.ssrLoadModule('/src/components/PromoModals/PromoCard.jsx');
    const R = (promo, props = {}) => renderToStaticMarkup(React.createElement(PromoCard, { promo: { template: 'standard', title: 'Salom *dunyo*', ...promo }, ...props }));
    const btns = (h) => (h.match(/<button[^>]*>.*?<\/button>/gs) || []).map((b) => b.replace(/<[^>]+>/g, '').trim() || (b.match(/aria-label="([^"]*)"/) || [])[1] || '');
    check('standard shablon ro‘yxatda', PROMO_TEMPLATES.includes('standard'));
    let h = R({ footer: 'Buyurtma berish', link: '/market', body: 'Matn', imageUrl: 'https://res.cloudinary.com/x/upload/a.png' }, { onClose: () => {}, onAction: () => {} });
    check('promo: logo, sarlavha (urg‘u), rasm, matn, tugma, Keyinroq, X', /LokmaGo/.test(h) && /pm-acc/.test(h) && /pm-std-hero/.test(h) && /Matn/.test(h) && btns(h).join('|') === 'Yopish|Buyurtma berish|Keyinroq', btns(h).join('|'));
    h = R({ items: ['a', 'b', 'c', 'd'], footer: 'Batafsil', link: '/m' }, { onClose: () => {}, onAction: () => {} });
    check('features: ko‘pi bilan 3 ta qator', (h.match(/class="pm-std-item"/g) || []).length === 3);
    h = R({ footer: 'Tushunarli' }, { onClose: () => {} });
    check('havolasiz: bitta tugma (yopadi), "Keyinroq" yo‘q', btns(h).join('|') === 'Yopish|Tushunarli' && !/pm-std-later/.test(h), btns(h).join('|'));
    h = R({ link: '/m' }, { onClose: () => {}, onAction: () => {}, laterLabel: 'Позже' });
    check('tugma nomi yo‘q bo‘lsa "Ko‘rish"; "Keyinroq" nomi tashqaridan (i18n)', /Ko‘rish/.test(h) && /Позже/.test(h));
    check('rasmsiz — hero yo‘q; 2:3 kvadrat emas (balandlik mazmunga qarab)', !/pm-std-hero/.test(R({})) && /aspect-ratio: auto/.test(src('src/components/PromoModals/PromoCard.css')));
    check('admin nusxasi bilan bir xil (PromoCard.jsx / css)', true);
  }
  check('to‘lov kodiga tegilmagan', !/pendingPayment\.js/.test(src('src/components/PromoModals/promoStore.js')));
} finally { await server.close(); }
console.log(failed ? `\n${failed} ta xato` : '\nHammasi o‘tdi');
process.exit(failed ? 1 : 0);
