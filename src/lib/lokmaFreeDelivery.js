/* LokmaGo TEKIN YETKAZISH aksiyasi — savatda ko'rsatish (sof funksiya, testlanadi: tests/lokmaFreeDelivery.test.mjs) */

/**
 * TEKIN YETKAZISH aksiyasi (server: quote → groups[].freeDelivery.applies): shu restoranlarda yetkazish 0.
 * Sof funksiya — narxlar obyektini o'zgartirmaydi, yangisini qaytaradi. Aksiya yo'q bo'lsa — aynan o'sha obyekt.
 * Yakuniy qaror buyurtma yaratilganda serverda; bu — mijozga oldindan ko'rsatish.
 */
export function applyFreeDeliveryPromo(pricing, quote, isPickup) {
  if (isPickup || !pricing?.perRestaurant?.length || !quote) return pricing;
  let changed = false;
  const perRestaurant = pricing.perRestaurant.map((r) => {
    const q = quote[String(r.restaurant?.id)];
    if (!q?.freeDelivery?.applies || !(r.deliveryFee > 0)) return r;
    if (r.quote && r.quote.deliveryAvailable === false) return r;   // yetkazib bo'lmaydigan manzil — o'zgarmaydi
    changed = true;
    return { ...r, deliveryFee: 0, freeGap: null, promoFreeDelivery: true };
  });
  if (!changed) return pricing;
  const deliveryFee = perRestaurant.reduce((s, r) => s + r.deliveryFee, 0);
  return { ...pricing, perRestaurant, deliveryFee, orderSum: pricing.orderSum - (pricing.deliveryFee - deliveryFee) };
}
