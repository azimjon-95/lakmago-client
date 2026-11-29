/**
 * Buyurtma hisob-kitobi.
 *
 * MUHIM: bu mantiq serverda ham bor (services/orderPricing.js).
 * Ikkalasi AYNAN bir xil işlaşi şart — aks holda mijoz bir
 * summani kŏrib boşqasini tŏlaydi.
 *
 * Ŏzgartirsañiz ikkalasini birga ŏzgartiring.
 */

/**
 * Yetkaziş haqi — MAHALLIY taxmin.
 *
 * Haqiqiy narxni SERVER hisoblaydi (masofa bŏyiça). Bu hisob
 * faqat manzil koordinatasi yŏq yoki server javobi hali
 * kelmagan paytda kŏrsatiladi.
 *
 * Ikki rejim, server bilan BIR XIL mantiq:
 *   flat  — bitta narx;
 *   perKm — bepul masofadan keyin har km uçun narx. Masofa
 *           noma'lum bŏlgani uçun bu yerda qat'iy narxga
 *           qaytiladi (server aniqlaştiradi).
 *
 * @param {number} [distanceKm] server bergan masofa (bŏlsa)
 */
export function calcDeliveryFee(subtotal, restaurant, isPickup, distanceKm = null) {
  if (isPickup) return 0;
  if (restaurant?.deliveryEnabled === false) return 0;

  const threshold = Number(restaurant?.freeDeliveryThreshold) || 0;
  if (threshold > 0 && subtotal >= threshold) return 0;

    const mode = restaurant?.delivery?.pricingMode === 'perKm' ? 'perKm' : 'flat';
  const flatFee = Math.max(0, Number(restaurant?.deliveryFee) || 0);

  if (mode === 'perKm') {
    /*
     * Boşlanğiç narx: `freeKm` masofagaça olinadigan summa
     * (0 = şu masofagaça bepul). Server: services/deliveryEngine.js.
     *   narx = basePrice + (masofa - freeKm) * perKm
     */
    const basePrice = Math.max(0, Math.round(Number(restaurant?.delivery?.basePrice) || 0));

    /*
     * Masofa FAQAT haqiqiy son bŏlsa ma'lum. `Number.isFinite(Number(x))`
     * bu yerda XATO edi: Number(null) === 0, ya'ni masofa NOMA'LUM (null)
     * bŏlsa ham "0 km" deb hisoblanib, narx 0 (bepul) çiqardi — server
     * esa bunday holda qat'iy narxga qaytadi. Savatda narx avval "bepul"
     * bŏlib turib, keyin sakrab ŏzgarardi.
     */
    if (typeof distanceKm === 'number' && Number.isFinite(distanceKm)) {
      const perKm = Math.max(0, Math.round(Number(restaurant?.delivery?.perKm) || 0)); // server: Math.round
      const freeKm = Math.max(0, Number(restaurant?.delivery?.freeKm) || 0);
      const paidKm = Math.max(0, distanceKm - freeKm);
      // Faqat km qismi 100 sŏmgaça yaxlitlanadi — server bilan bir xil
      return basePrice + Math.round((paidKm * perKm) / 100) * 100;
    }

    // Masofa noma'lum: qat'iy narx, lekin boşlanğiç narxdan kam emas (server bilan bir xil)
    return Math.max(flatFee, basePrice);
  }

  return flatFee;
}

/** Xizmat haqi — foiz, min/max bilan. */
export function calcServiceFee(subtotal, restaurant) {
  const percent = Number(restaurant?.serviceFeePercent) || 0;
  if (percent <= 0) return 0;

  let fee = Math.round(subtotal * percent / 100);

  const min = Number(restaurant?.serviceFeeMin) || 0;
  const max = Number(restaurant?.serviceFeeMax) || 0;
  if (min > 0 && fee < min) fee = min;
  if (max > 0 && fee > max) fee = max;

  return fee;
}

/** Minimal summa yetadimi. */
export function checkMinOrder(subtotal, restaurant, isPickup) {
  if (isPickup) return { ok: true, missing: 0, min: 0 };

  const min = Number(restaurant?.minOrderAmount) || 0;
  if (min <= 0 || subtotal >= min) return { ok: true, missing: 0, min };

  return { ok: false, missing: min - subtotal, min };
}

/** Bepul yetkazişgaça qança qolgan. null = kŏrsatilmaydi. */
export function freeDeliveryGap(subtotal, restaurant, isPickup) {
  if (isPickup) return null;

  const fee = Number(restaurant?.deliveryFee) || 0;
  const threshold = Number(restaurant?.freeDeliveryThreshold) || 0;

  if (fee <= 0 || threshold <= 0) return null;
  if (subtotal >= threshold) return 0;

  return threshold - subtotal;
}

/**
 * Olib ketiş chegirmasi.
 *
 * Restoran ŏzi olib ketuvçilarga foiz beradi — kuryer
 * xarajati yŏq, şuniñ uçun mijozga ham arzonroq.
 *
 * Faqat TAOMLAR summasidan hisoblanadi: yetkaziş haqi
 * olib ketişda allaqaçon nol, xizmat haqidan çegirma
 * beriş esa restoran nazarda tutgan narsa emas.
 *
 * Serverdagi controllers/misc.js bilan AYNAN bir xil
 * bŏlişi şart — aks holda mijoz bir summani kŏrib
 * boşqasini tŏlaydi.
 */
export function calcPickupDiscount(subtotal, restaurant, isPickup) {
  if (!isPickup) return 0;

  const percent = Number(restaurant?.pickupDiscountPercent) || 0;
  if (percent <= 0) return 0;

  return Math.round(subtotal * percent / 100);
}
