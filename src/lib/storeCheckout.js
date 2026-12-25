/*
 * DO'KON SAHIFASI — pastki panel holati (sof funksiya).
 * min — do'konning minimal buyurtmasi. Yaqin manzil uchun admin kichikroq minimalka bergan bo'lsa (nearMinOrder), tugma SHU chegarada ochiladi:
 * mijoz manzili yaqin bo'lsa bekorga to'silmasin; yakuniy tekshiruv baribir savatda va serverda (lib/pricing.js checkMinOrder).
 * Hisobga faqat SHU do'kon mahsulotlari olinadi — boshqa do'kondagi summa minimalkani ochmaydi.
 */
export function storeCheckoutState({ items, restaurantId, minOrder, nearMin }) {
  const list = items || [];
  const own = list.filter((i) => String(i?.dish?.restaurantId) === String(restaurantId));
  const subtotal = own.reduce((sum, i) => sum + (Number(i.unitPrice) || 0) * (Number(i.quantity) || 0), 0);
  const count = list.reduce((n, i) => n + (Number(i?.quantity) || 0), 0);
  const min = Math.max(0, Number(minOrder) || 0);
  const near = Number(nearMin);
  const gate = Number.isFinite(near) && near >= 0 && nearMin != null ? Math.min(min, near) : min;
  return { subtotal, count, min, missing: Math.max(0, gate - subtotal), ready: count > 0 && subtotal >= gate };
}
