import test from 'node:test';
import assert from 'node:assert/strict';
import { applyFreeDeliveryPromo } from '../src/lib/lokmaFreeDelivery.js';

const base = () => ({
  perRestaurant: [
    { restaurant: { id: 'r1' }, subtotal: 120000, deliveryFee: 15000, quote: { deliveryAvailable: true }, freeGap: 30000 },
    { restaurant: { id: 'r2' }, subtotal: 50000, deliveryFee: 10000, quote: null, freeGap: null },
  ],
  subtotal: 170000, deliveryFee: 25000, serviceFee: 0, pickupDiscount: 0, orderSum: 195000,
});

test('aksiya qo‘llangan restoranda yetkazish 0, jami kamayadi', () => {
  const p = applyFreeDeliveryPromo(base(), { r1: { freeDelivery: { applies: true } } }, false);
  assert.equal(p.perRestaurant[0].deliveryFee, 0);
  assert.equal(p.perRestaurant[0].promoFreeDelivery, true);
  assert.equal(p.perRestaurant[0].freeGap, null);
  assert.equal(p.perRestaurant[1].deliveryFee, 10000);
  assert.equal(p.deliveryFee, 10000);
  assert.equal(p.orderSum, 180000);
});

test('aksiya yo‘q / eski server / "yana X" — narxlar o‘zgarmaydi (aynan o‘sha obyekt)', () => {
  const b = base();
  assert.equal(applyFreeDeliveryPromo(b, {}, false), b);
  assert.equal(applyFreeDeliveryPromo(b, { r1: { gifts: [], next: null } }, false), b);
  assert.equal(applyFreeDeliveryPromo(b, { r1: { freeDelivery: { applies: false, missing: 5000 } } }, false), b);
});

test('olib ketish va yetkazib bo‘lmaydigan manzil — o‘zgarmaydi', () => {
  const b = base();
  assert.equal(applyFreeDeliveryPromo(b, { r1: { freeDelivery: { applies: true } } }, true), b);
  b.perRestaurant[0].quote.deliveryAvailable = false;
  assert.equal(applyFreeDeliveryPromo(b, { r1: { freeDelivery: { applies: true } } }, false), b);
});

test('kirish obyekti o‘zgartirilmaydi', () => {
  const b = base();
  applyFreeDeliveryPromo(b, { r1: { freeDelivery: { applies: true } }, r2: { freeDelivery: { applies: true } } }, false);
  assert.equal(b.perRestaurant[0].deliveryFee, 15000);
  assert.equal(b.deliveryFee, 25000);
});
