/**
 * ═══ ÇEGIRMA — YAGONA QOIDA ═══
 *
 * Taom çegirmada = eski narx (oldPrice) joriy narxdan (price)
 * katta. Kartadagi "−N%" belgisi, "Super Çegirmalar" bŏlimi va
 * "Tavsiya qilamiz" dan çegirmalilarni çiqarib taşlaş — HAMMASI
 * şu bitta funksiyadan foydalanadi. Server ham aynan şu şartni
 * işlatadi (lakmago-server: constants/dishCategories.js).
 */
export function isDiscountedDish(dish) {
  const price = Number(dish?.price);
  const oldPrice = Number(dish?.oldPrice);
  return Number.isFinite(price) && Number.isFinite(oldPrice) && oldPrice > price && price >= 0;
}

/** Çegirma foizi (butun son). Çegirma bŏlmasa 0. */
export function discountPercent(dish) {
  if (!isDiscountedDish(dish)) return 0;
  return Math.round((1 - Number(dish.price) / Number(dish.oldPrice)) * 100);
}
