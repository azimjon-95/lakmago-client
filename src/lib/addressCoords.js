/*
 * ═══════════════════════════════════════════════════════════
 * MANZIL KOORDINATASI — YETKAZIŞDA MAJBURIY
 * ═══════════════════════════════════════════════════════════
 *
 * Yetkazişda kuryerga aniq nuqta kerak (xaritada "Yŏl kŏrsatiş")
 * va per-km yetkaziş narxi ham şuña boğliq: nuqta bŏlmasa narx
 * 0 yoki qat'iy narxga tuşib qolardi.
 *
 * NEGA `Number(x)` + `Number.isFinite` YETARLI EMAS:
 *   Number(null) === 0,  Number('') === 0,  Number(false) === 0
 * va Number.isFinite(0) === true — ya'ni lat/lng `null` yoki bŏş
 * satr bŏlgan (serverdan koordinatasiz kelgan) manzil tekşiruvdan
 * ŎTIB KETARDI. Şuniñ uçun avval qiymatniñ TURI tekshiriladi.
 */

/** Son yoki sonli satr → son; qolgan hamma narsa (null, '', undefined, NaN, obyekt) → null. */
export function toCoord(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/**
 * Manzilda haqiqiy xarita nuqtasi bormi.
 * (0, 0) — "Null Island" — haqiqiy manzil emas, joylaşuv olinmagan
 * paytdagi standart qiymat: rad etiladi (lib/location.js ham şunday).
 */
export function hasValidCoords(address) {
  const lat = toCoord(address?.lat);
  const lng = toCoord(address?.lng);
  if (lat === null || lng === null) return false;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return false;
  if (lat === 0 && lng === 0) return false;
  return true;
}

/**
 * Yetkaziş buyurtmasidan oldiñi manzil tekshiruvi.
 *
 * @returns {{ ok: true } | { ok: false, reason: 'no_address'|'no_point', panel: 'sheet'|'flow' }}
 *   panel — qaysi oyna oçilişi kerak:
 *     'sheet' — manzillar rŏyxati (boshqa, nuqtali manzil tanlaş mumkin
 *               yoki rŏyxatdan "qŏşiş");
 *     'flow'  — xaritadan yañi manzil qŏşiş oqimi (nuqtali manzil
 *               umuman yŏq — rŏyxat oçişniñ foydasi yŏq, mijoz 1 bosiş
 *               tejaydi).
 */
export function deliveryAddressCheck({ isPickup, selectedAddress, addresses = [] }) {
  if (isPickup) return { ok: true };
  if (!selectedAddress) return { ok: false, reason: 'no_address', panel: 'sheet' };
  if (hasValidCoords(selectedAddress)) return { ok: true };
  return { ok: false, reason: 'no_point', panel: addresses.some(hasValidCoords) ? 'sheet' : 'flow' };
}
