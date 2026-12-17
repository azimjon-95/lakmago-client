/**
 * Buyurtma hisob-kitobi.
 *
 * MUHIM: bu mantiq serverda ham bor (services/orderPricing.js).
 * Ikkalasi AYNAN bir xil ishlashi shart — aks holda mijoz bir
 * summani ko'rib boshqasini to'laydi.
 *
 * O'zgartirsangiz ikkalasini birga o'zgartiring.
 */

/**
 * Yetkazish haqi — MAHALLIY taxmin.
 *
 * Haqiqiy narxni SERVER hisoblaydi (masofa bo'yicha). Bu hisob
 * faqat manzil koordinatasi yo'q yoki server javobi hali
 * kelmagan paytda ko'rsatiladi.
 *
 * Ikki rejim, server bilan BIR XIL mantiq:
 *   flat  — bitta narx;
 *   perKm — bepul masofadan keyin har km uchun narx. Masofa
 *           noma'lum bo'lgani uchun bu yerda qat'iy narxga
 *           qaytiladi (server aniqlashtiradi).
 *
 * @param {number} [distanceKm] server bergan masofa (bo'lsa)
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
     * Boshlang'ich narx: `freeKm` masofagacha olinadigan summa
     * (0 = shu masofagacha bepul). Server: services/deliveryEngine.js.
     *   narx = basePrice + (masofa - freeKm) * perKm
     */
    const basePrice = Math.max(0, Math.round(Number(restaurant?.delivery?.basePrice) || 0));

    /*
     * Masofa FAQAT haqiqiy son bo'lsa ma'lum. `Number.isFinite(Number(x))`
     * bu yerda XATO edi: Number(null) === 0, ya'ni masofa NOMA'LUM (null)
     * bo'lsa ham "0 km" deb hisoblanib, narx 0 (bepul) chiqardi — server
     * esa bunday holda qat'iy narxga qaytadi. Savatda narx avval "bepul"
     * bo'lib turib, keyin sakrab o'zgarardi.
     */
    if (typeof distanceKm === 'number' && Number.isFinite(distanceKm)) {
      const perKm = Math.max(0, Math.round(Number(restaurant?.delivery?.perKm) || 0)); // server: Math.round
      const freeKm = Math.max(0, Number(restaurant?.delivery?.freeKm) || 0);
      const paidKm = Math.max(0, distanceKm - freeKm);
      // Faqat km qismi 100 so'mgacha yaxlitlanadi — server bilan bir xil
      return basePrice + Math.round((paidKm * perKm) / 100) * 100;
    }

    // Masofa noma'lum: qat'iy narx, lekin boshlang'ich narxdan kam emas (server bilan bir xil)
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

/**
 * Shu manzil uchun minimalka: server /maps/delivery-quote javobidagi `minOrderAmount` USTUN
 * (yaqin manzil qoidasi — masalan 1 km gacha 20 000 so'm; server services/nearMinOrder.js bilan bir xil hisob).
 * Javob yo'q yoki eski server bo'lsa — restoranning o'z minimalkasi. Restoran obyekti o'zgartirilmaydi (nusxa).
 */
export function minOrderRestaurant(restaurant, quote) {
  const q = quote?.minOrderAmount;
  if (typeof q === 'number' && Number.isFinite(q) && q >= 0) return { ...restaurant, minOrderAmount: q };
  return restaurant;
}

/** Bepul yetkazishgacha qancha qolgan. null = ko'rsatilmaydi. */
export function freeDeliveryGap(subtotal, restaurant, isPickup) {
  if (isPickup) return null;

  const fee = Number(restaurant?.deliveryFee) || 0;
  const threshold = Number(restaurant?.freeDeliveryThreshold) || 0;

  if (fee <= 0 || threshold <= 0) return null;
  if (subtotal >= threshold) return 0;

  return threshold - subtotal;
}

/**
 * Olib ketish chegirmasi.
 *
 * Restoran o'zi olib ketuvchilarga foiz beradi — kuryer
 * xarajati yo'q, shuning uchun mijozga ham arzonroq.
 *
 * Faqat TAOMLAR summasidan hisoblanadi: yetkazish haqi
 * olib ketishda allaqachon nol, xizmat haqidan chegirma
 * berish esa restoran nazarda tutgan narsa emas.
 *
 * Serverdagi controllers/misc.js bilan AYNAN bir xil
 * bo'lishi shart — aks holda mijoz bir summani ko'rib
 * boshqasini to'laydi.
 */
export function calcPickupDiscount(subtotal, restaurant, isPickup) {
  if (!isPickup) return 0;

  const percent = Number(restaurant?.pickupDiscountPercent) || 0;
  if (percent <= 0) return 0;

  return Math.round(subtotal * percent / 100);
}
