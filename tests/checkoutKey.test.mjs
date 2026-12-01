import test from 'node:test';
import assert from 'node:assert/strict';
import { cartSignature, getCheckoutKey, clearCheckoutKey, _resetCheckoutKeyForTest } from '../src/lib/checkoutKey.js';

const g = (rid, items) => ({ restaurant: { id: rid }, items: items.map(([d, q]) => ({ dish: { id: d }, quantity: q, selectedOptions: [] })) });
const base = { fulfillment: 'delivery', addressLat: 41.3, addressLng: 69.2, timingMode: 'asap', paymentMethod: 'click' };
const reset = () => { _resetCheckoutKeyForTest(); clearCheckoutKey(); };

test('bir xil savat — qayta urinishda bir xil key', () => {
  reset();
  const sig = cartSignature({ ...base, groups: [g('a', [['d1', 1]]), g('b', [['d2', 2]])] });
  assert.equal(getCheckoutKey(sig), getCheckoutKey(sig));
});
test('restoran/pozitsiya tartibi key\'ni o\'zgartirmaydi', () => {
  reset();
  const s1 = cartSignature({ ...base, groups: [g('a', [['d1', 1], ['d3', 1]]), g('b', [['d2', 2]])] });
  const s2 = cartSignature({ ...base, groups: [g('b', [['d2', 2]]), g('a', [['d3', 1], ['d1', 1]])] });
  assert.equal(s1, s2);
});
test('savat o\'zgarsa — yangi key (server 409 bermasligi uchun)', () => {
  reset();
  const k1 = getCheckoutKey(cartSignature({ ...base, groups: [g('a', [['d1', 1]]), g('b', [['d2', 2]])] }));
  const k2 = getCheckoutKey(cartSignature({ ...base, groups: [g('a', [['d1', 2]]), g('b', [['d2', 2]])] }));
  assert.notEqual(k1, k2);
});
test('manzil/to\'lov usuli o\'zgarsa — yangi key', () => {
  reset();
  const gs = [g('a', [['d1', 1]]), g('b', [['d2', 2]])];
  const k1 = getCheckoutKey(cartSignature({ ...base, groups: gs }));
  const k2 = getCheckoutKey(cartSignature({ ...base, addressLat: 41.4, groups: gs }));
  assert.notEqual(k1, k2);
});
test('clear — keyingi savat yangi key oladi; format serverga mos', () => {
  reset();
  const sig = cartSignature({ ...base, groups: [g('a', [['d1', 1]]), g('b', [['d2', 2]])] });
  const k1 = getCheckoutKey(sig);
  assert.match(k1, /^[A-Za-z0-9_-]{8,64}$/);
  clearCheckoutKey();
  assert.notEqual(getCheckoutKey(sig), k1);
});
