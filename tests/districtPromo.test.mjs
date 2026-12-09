/*
 * HUDUDLI REKLAMA (mijoz): so'rovga hudud qo'shiladi, hudud aniqlanguncha qisqa kutiladi, hudud o'zgarsa ro'yxat qayta olinadi.
 * npm run test:district-promo
 */
import { createServer } from 'vite';
import { readFileSync } from 'node:fs';

process.env.VITE_DISTRICT_SELECTOR_ENABLED = 'true';
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } });
let failed = 0;
const check = (n, c, x = '') => { console.log((c ? '  ✓ ' : '  ✗ FAIL: ') + n + (c ? '' : ` ${x}`)); if (!c) failed += 1; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
try {
  const S = await server.ssrLoadModule('/src/components/PromoModals/promoStore.js');
  const D = await server.ssrLoadModule('/src/store/district.js');
  const C = await server.ssrLoadModule('/src/lib/catalogDistrict.js');
  const { api } = await server.ssrLoadModule('/src/api/index.js');
  const meta = { catalogFilterEnabled: true, supported: ['pop', 'chust', 'uychi'] };

  // 1) Sof qoida
  const base = { enabled: true, metaReady: true, meta, activeId: null, resolving: false };
  check('flag o\'chiq — kutilmaydi', S.districtSettled({ ...base, enabled: false, metaReady: false }));
  check('/districts javobi kelmagan — kutiladi', !S.districtSettled({ ...base, metaReady: false }));
  check('server hudud filtri o\'chiq — kutilmaydi', S.districtSettled({ ...base, meta: { catalogFilterEnabled: false } }));
  check('hudud bor — kutilmaydi', S.districtSettled({ ...base, activeId: 'pop', resolving: true }));
  check('hudud yo\'q, GPS tekshirilmoqda — kutiladi', !S.districtSettled({ ...base, resolving: true }));
  check('hudud yo\'q, GPS tugagan — kutilmaydi', S.districtSettled(base));

  // 2) So'rov yo'li
  D.useDistrictMeta.getState().setMeta(meta, []);
  D.useDistrict.setState({ activeDistrictId: 'pop', isResolving: false });
  check('reklama so\'roviga hudud qo\'shiladi', C.withCatalogDistrict('/promo-modals/active', 'GET') === '/promo-modals/active?district=pop', C.withCatalogDistrict('/promo-modals/active', 'GET'));
  check('POST track — tegilmaydi', C.withCatalogDistrict('/promo-modals/x/track', 'POST') === '/promo-modals/x/track');
  D.useDistrict.setState({ activeDistrictId: null });
  check('hudud yo\'q — yo\'l eskicha', C.withCatalogDistrict('/promo-modals/active', 'GET') === '/promo-modals/active');

  // 3) Ochilishda hudud hali aniqlanmoqda → kutadi, aniqlangach o'sha hudud bilan so'raydi
  const calls = [];
  api.getPromoModals = async () => { calls.push(C.activeCatalogDistrict()); return [{ id: 'a', key: 'a:1', format: 'sheet', frequency: 'custom' }]; };
  D.useDistrictMeta.setState({ ready: false, meta: null });
  D.useDistrict.setState({ activeDistrictId: null, isResolving: true });
  S.usePromoStore.setState({ list: null, loadedDistrict: null, modalOpen: false, reloadAfterClose: false });
  const p = S.loadPromos();
  await sleep(150);
  check('hudud aniqlanguncha so\'rov yuborilmaydi', calls.length === 0, `calls=${calls}`);
  D.useDistrictMeta.getState().setMeta(meta, []);
  await sleep(50);
  check('meta kelsa ham GPS tugamaguncha kutadi', calls.length === 0);
  D.useDistrict.setState({ activeDistrictId: 'pop', isResolving: false });
  await p;
  check('hudud aniqlangach — o\'sha hudud bilan so\'raladi', calls.join() === 'pop', calls.join());
  check('ro\'yxat qaysi hududniki — eslab qolinadi', S.usePromoStore.getState().loadedDistrict === 'pop');

  // 4) Hudud o'zgardi → ro'yxat qayta olinadi
  const un = S.watchPromoDistrict();
  D.useDistrict.setState({ activeDistrictId: 'chust' });
  check('Popdan Chustga o\'tdi — ro\'yxat tozalandi (qayta yuklanadi)', S.usePromoStore.getState().list === null);
  await S.loadPromos();
  check('Chust bilan qayta so\'raldi', calls.at(-1) === 'chust' && S.usePromoStore.getState().loadedDistrict === 'chust');
  S.usePromoStore.getState().openModal();
  D.useDistrict.setState({ activeDistrictId: 'uychi' });
  check('modal ochiq — ro\'yxat darhol o\'chirilmaydi', S.usePromoStore.getState().list !== null && S.usePromoStore.getState().reloadAfterClose === true);
  S.usePromoStore.getState().closeModal();
  check('modal yopilgach — qayta yuklanadi', S.usePromoStore.getState().list === null && S.usePromoStore.getState().reloadAfterClose === false);
  await S.loadPromos();
  D.useDistrict.setState({ isResolving: true });
  check('hudud o\'zgarmasa — qayta yuklanmaydi', S.usePromoStore.getState().list !== null);
  un();

  // 5) Hudud hech aniqlanmasa — cheksiz kutmaydi
  D.useDistrictMeta.setState({ ready: false, meta: null });
  S.usePromoStore.setState({ list: null });
  const t0 = Date.now();
  await S.loadPromos();
  const waited = Date.now() - t0;
  check(`javob kelmasa ham ~${S.DISTRICT_WAIT_MS} ms dan keyin hududsiz so'raladi`, waited >= S.DISTRICT_WAIT_MS - 50 && waited < S.DISTRICT_WAIT_MS + 1500 && calls.at(-1) === null, `waited=${waited} last=${calls.at(-1)}`);

  // 6) Ulanish
  check('host hudud kuzatuvini yoqadi', /useEffect\(\(\) => watchPromoDistrict\(\), \[\]\)/.test(src('src/components/PromoModals/PromoModals.jsx')));
  check('/districts xatosida ham "ready"', /setReady\(\)/.test(src('src/hooks/useDistrictEngine.js')));
} catch (e) {
  failed += 1; console.error(e);
} finally {
  await server.close();
}
console.log(failed ? `\n${failed} ta XATO` : '\nHAMMASI O‘TDI');
process.exit(failed ? 1 : 0);
