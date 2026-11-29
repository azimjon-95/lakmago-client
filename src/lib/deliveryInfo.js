import { calcDeliveryFee } from './pricing.js';

/*
 * ═══════════════════════════════════════════════════════════
 * YETKAZIŞ ŞARTLARI — MIJOZGA QANDAY KŎRSATILADI
 * ═══════════════════════════════════════════════════════════
 *
 * Restoran yetkazişni ikki xil hisoblaşi mumkin:
 *   flat  — bitta narx (`deliveryFee`), masofaga boğliq emas;
 *   perKm — kilometrga qarab: boşlanğiç masofagaça (freeKm) belgilañan
 *           summa (basePrice, 0 = bepul), undan keyin har km uçun perKm
 *           QŎŞILIB boradi.
 *
 * MUAMMO: mijoz ilovasi HAR DOIM `deliveryFee` ni kŏrsatardi. Kilometrli
 * restoranda bu maydon faqat ZAXIRA narx (masofa noma'lum bŏlganda):
 *   • `deliveryFee = 15 000` — kartoçka "15 000 sŏm" deb yozardi, aslida
 *     narx 5 000 dan boşlanib km ga qarab ŏsadi;
 *   • `deliveryFee = 0` — kartoçka "Bepul yetkaziş" deb yozardi va qidiruvdagi
 *     "Bepul yetkaziş" filtriga tuşardi, holbuki mijoz har km uçun tŏlaydi.
 *
 * Bu modul HAMMA joy uçun (ma'lumot oynasi, kartoçka, restoran sahifasi,
 * qidiruv) yagona qoidani beradi. Narx misollari lib/pricing.js dagi AYNAN
 * şu formuladan olinadi (u serverdagi deliveryEngine.js bilan bir xil
 * ekani sinovdan ŏtgan) — ekrandagi misol savatdagi narxdan farq qilmaydi.
 */

const num = (x) => {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
};

/**
 * @returns {
 *   { mode: 'off' }                                   — yetkaziş ŏçirilgan
 * | { mode: 'flat', fee, free, threshold, maxKm }     — bitta narx
 * | { mode: 'perKm', freeKm, basePrice, perKm, hasFirstTier, threshold, maxKm, examples }
 * }
 */
export function deliveryTerms(r) {
  if (r?.deliveryEnabled === false) return { mode: 'off' };

  const maxKm = Math.max(0, num(r?.delivery?.maxDistanceKm));

  if (r?.delivery?.pricingMode !== 'perKm') {
    const fee = Math.max(0, num(r?.deliveryFee));
    return {
      mode: 'flat',
      fee,
      free: fee === 0,
      // Bepul yetkaziş çegarasi faqat narx pullik bŏlsa mantiqli
      threshold: fee > 0 ? Math.max(0, num(r?.freeDeliveryThreshold)) : 0,
      maxKm,
    };
  }

  const d = r.delivery;
  const basePrice = Math.max(0, Math.round(num(d.basePrice)));
  const perKm = Math.max(0, Math.round(num(d.perKm)));
  const freeKm = Math.max(0, num(d.freeKm));
  const threshold = Math.max(0, num(r?.freeDeliveryThreshold));

  /*
   * Har km uçun 0 bŏlsa masofa narxga ta'sir qilmaydi — bu aslida
   * BITTA narx (basePrice; 0 bŏlsa hamma joyda bepul). "Kilometrga qarab"
   * deb yoziş mijozni chalğitardi.
   */
  if (perKm === 0) {
    return {
      mode: 'flat',
      fee: basePrice,
      free: basePrice === 0,
      threshold: basePrice > 0 ? threshold : 0,
      maxKm,
    };
  }

  // Misollar: bepul masofadan 2 va 4 km keyin (radiusdan uzoq bŏlmasin)
  const from = Math.ceil(freeKm);
  let kms = [from + 2, from + 4].filter((km) => !maxKm || km <= maxKm);
  if (!kms.length && maxKm > freeKm) kms = [maxKm];
  const examples = kms.map((km) => ({ km, price: calcDeliveryFee(0, r, false, km) }));

  return {
    mode: 'perKm',
    freeKm,
    basePrice,
    perKm,
    // "X km gaça ..." qatori kerakmi (masofa yoki boşlanğiç narx bor)
    hasFirstTier: freeKm > 0 || basePrice > 0,
    threshold,
    maxKm,
    examples,
  };
}

/**
 * Haqiqatan ham HAMMA masofada bepulmi ("Bepul yetkaziş" belgisi va
 * qidiruv filtri uçun). Kilometrli restoran — bepul emas (1 km gaça bepul
 * bŏlsa ham keyin pullik); yetkaziş ŏçirilgan restoran ham emas.
 */
export function isFreeDelivery(r) {
  const t = deliveryTerms(r);
  return t.mode === 'flat' && t.free;
}

/**
 * Kartoçkadagi QISQA yozuv uçun tur.
 *   { kind: 'free' }                    — bepul yetkaziş
 *   { kind: 'flat', price }             — bitta narx
 *   { kind: 'from', price }             — "5 000 dan" (kilometrli, boşlanğiç narx bor)
 *   { kind: 'freeUpTo', km }            — "1 km gaça bepul" (kilometrli, boşlanğiç narx 0)
 *   { kind: 'perKm', price }            — "har km 2 000" (kilometrli, bepul masofa ham yŏq)
 *   null                                — yetkaziş yŏq (kŏrsatilmaydi)
 */
export function cardDeliveryLabel(r) {
  const t = deliveryTerms(r);
  if (t.mode === 'off') return null;
  if (t.mode === 'flat') return t.free ? { kind: 'free' } : { kind: 'flat', price: t.fee };
  if (t.basePrice > 0) return { kind: 'from', price: t.basePrice };
  if (t.freeKm > 0) return { kind: 'freeUpTo', km: t.freeKm };
  return { kind: 'perKm', price: t.perKm };
}

/** Ma'lumot oynasi/havolasi kŏrsatilişi kerakmi (yetkazish haqida aytadigan gap bor). */
export function hasDeliveryTerms(r) {
  const t = deliveryTerms(r);
  return t.mode === 'perKm' || t.mode === 'off' || (t.mode === 'flat' && !t.free);
}
