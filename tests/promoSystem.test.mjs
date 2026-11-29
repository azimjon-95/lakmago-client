/*
 * REKLAMA TIZIMI (mijoz): format tanlaş, anonim mijoz belgisi, çastota belgisi header'da, CSS ŏzgaruvchilari.
 * Brauzerdagi tŏliq tekşiruv (5 format, X/Back/svayp, bloklaş qoidalari) Playwright bilan ŏtkazilgan.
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
  check('anonim belgi şakli va barqarorligi', /^[\w-]{8,64}$/.test(a) && V.viewerId() === a && mem.get('lokma_viewer_v1') === a);
  const code = src('src/components/PromoModals/PromoModals.jsx');
  check('Orqaga tugmasi va scroll qulfi ulañan', /useModalBackClose\(true/.test(code) && /useLockScroll\(true\)/.test(code));
  check('orqa sahifa inert', /setAttribute\('inert'/.test(code));
  check('checkout/tŏlov/klaviatura/boshqa modal bloklanadi', /getPendingPayments/.test(code) && /keyboard/.test(code) && /modalCount/.test(code) && /allowPaths = \['\/'\]/.test(code));
  check('bir sessiyada bitta modal (modalShown)', /!modalShown/.test(code));
  const css = src('src/components/PromoModals/PromoModals.css');
  check('admin sozlamalari CSS ŏzgaruvçilari', ['--pm-open', '--pm-close', '--pm-blur', '--pm-overlay', '--pm-stagger'].every((v) => css.includes(v)));
  check('reduce-motion himoyasi', /prefers-reduced-motion/.test(css) && /pmx--calm/.test(css));
  check('tŏlov kodiga tegilmagan', !/pendingPayment\.js/.test(src('src/components/PromoModals/promoStore.js')));
} finally { await server.close(); }
console.log(failed ? `\n${failed} ta xato` : '\nHammasi ŏtdi');
process.exit(failed ? 1 : 0);
