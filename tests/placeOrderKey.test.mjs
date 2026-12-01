/*
 * placeOrder ↔ checkoutKey: server bilan shartnoma (Vite SSR, api.createOrder soxtalashtirilgan).
 * npm run test:place-order-key
 */
import { createServer } from 'vite';
globalThis.localStorage = (() => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; })();
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } });
let bad = 0;
const check = (n, c) => { console.log((c ? '  ✓ ' : '  ✗ FAIL: ') + n); if (!c) bad++; };
try {
  const { api } = await server.ssrLoadModule('/src/api/index.js');
  const { useOrders } = await server.ssrLoadModule('/src/store/orders.js');
  const { _resetCheckoutKeyForTest, clearCheckoutKey } = await server.ssrLoadModule('/src/lib/checkoutKey.js');
  const HEX = { a: 'a'.repeat(24), b: 'b'.repeat(24), c: 'c'.repeat(24) };
  const mkGroup = (id, dish = 'd') => ({ restaurant: { id: HEX[id], name: `R${id}`, deliveryMin: 20, deliveryMax: 30, deliveryFee: 10000 }, items: [{ dish: { id: `${dish}${id}`, name: 'Taom' }, quantity: 1, unitPrice: 15000 }], subtotal: 15000 });
  const sent = [];
  let behave = () => ({ groupId: 'G1', orders: [{ _id: 'o1', restaurantId: 'a', items: [], total: 1 }, { _id: 'o2', restaurantId: 'b', items: [], total: 1 }] });
  api.createOrder = async (p) => { sent.push(JSON.parse(JSON.stringify(p))); const r = behave(sent.length); if (r instanceof Error) throw r; return r; };
  const place = (groups, method) => useOrders.getState().placeOrder(groups, 1, { id: 'x', address: 'A', lat: 41.3, lng: 69.2 }, 'Click', method, '+998900000000', 0, { fulfillment: 'delivery' });
  const reset = () => { sent.length = 0; _resetCheckoutKeyForTest(); clearCheckoutKey(); };

  reset(); await place([mkGroup('a'), mkGroup('b')], 'click');
  check('2 restoran + karta: checkoutKey yuboriladi', typeof sent[0].checkoutKey === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(sent[0].checkoutKey));
  await place([mkGroup('a'), mkGroup('b')], 'click');
  check('bir xil savat qayta yuborilsa — BIR XIL key', sent[1].checkoutKey === sent[0].checkoutKey);
  await place([mkGroup('a'), mkGroup('c')], 'click');
  check('savat o\'zgarsa — yangi key', sent[2].checkoutKey !== sent[0].checkoutKey);

  reset(); behave = () => ({ groupId: 'G1', orders: [{ _id: 'o1', restaurantId: 'a', items: [], total: 1 }] });
  await place([mkGroup('a'), mkGroup('b')], 'cash');
  check('naqd: key YUBORILMAYDI (eski oqim)', !('checkoutKey' in sent[0]));
  await place([mkGroup('a')], 'click');
  check('bitta restoran + karta: key YUBORILMAYDI (eski oqim)', !('checkoutKey' in sent[1]));

  reset();
  behave = (n) => (n === 1 ? Object.assign(new Error('expired'), { code: 'CHECKOUT_KEY_EXPIRED' }) : { groupId: 'G2', orders: [{ _id: 'o9', restaurantId: 'a', items: [], total: 1 }] });
  const res = await place([mkGroup('a'), mkGroup('b')], 'click');
  check('CHECKOUT_KEY_EXPIRED: BIR marta yangi key bilan qayta yuborildi', sent.length === 2 && sent[0].checkoutKey !== sent[1].checkoutKey && res.groupId === 'G2');

  reset(); behave = () => Object.assign(new Error('boshqa'), { code: 'MULTI_CARD_UNAVAILABLE' });
  let thrown = null; try { await place([mkGroup('a'), mkGroup('b')], 'click'); } catch (e) { thrown = e; }
  check('MULTI_CARD_UNAVAILABLE: avto-qayta urinish YO\'Q, xato yuqoriga uzatiladi', sent.length === 1 && thrown?.code === 'MULTI_CARD_UNAVAILABLE');
} finally { await server.close(); }
console.log(bad ? `✗ ${bad} ta XATO` : '✓ hammasi o\'tdi');
process.exit(bad ? 1 : 0);
