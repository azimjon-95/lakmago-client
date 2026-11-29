/*
 * ═══ HOZIRGI JOY: BARQAROR GPS NUQTA (bir martalik manzil uçun) ═══
 *
 * "Hozirgi joyimga yetkaziş" bosilganda BITTA ŏlçovga işonilmaydi: GPS bir joyda turganda ham 20–50 m "tebranadi",
 * birinçi ŏlçov esa kŏpinça eski (keshdagi) yoki past aniqlikda. Şuniñ uçun YAÑI ŏlçovlar yiğiladi
 * (lib/gpsSource.js oqimi), oxirgi WINDOW tasidan aniqlikka vaznlañan ŏrtaça nuqta olinadi (lib/gpsCheck.js `estimate`)
 * va koordinata BARQARORLAŞGUNÇA kutiladi.
 *
 *   ok    — barqaror (kamida 2 ta YAÑI ŏlçov, xato U ≤ GOOD_ACC_M)            → tŏğridan-tŏğri tasdiqlaş mumkin
 *   weak  — aniqlik ŏrtaça (GOOD < U ≤ USABLE)                                   → tasdiqlaş mumkin, lekin qayta aniqlash/xaritada tŏğrilaş taklif qilinadi
 *   poor  — aniqlik past (U > USABLE)                                              → tasdiqlab BŎLMAYDI: qayta aniqlaş yoki xaritadan nuqta tanlaş
 *
 * Bitta yagona ŏlçov (GPS sekin/oqim yŏq): u ŏzi ≤ GOOD_ACC_M bŏlsa ham faqat vaqt tugagaç ('ok') qabul qilinadi —
 * "eski keşdagi nuqta" bilan adaşmaslik uçun kamida MIN_SAMPLES ta ŏlçovni kutamiz.
 *
 * Bu fayl faqat gpsCheck.js ni import qiladi (toza mantiq) — Node'da vaqtni sun'iy boşqarib sinaladi (tests/currentFix.test.mjs).
 */
import { GPS, estimate } from './gpsCheck.js';

export const ONCE = {
  GOOD_ACC_M: 50,        // shundan aniq → barqaror
  USABLE_ACC_M: 100,     // şundan yomon bŏlsa tasdiqlab bŏlmaydi
  MIN_SAMPLES: 2,        // erta çiqiş uçun kamida şunça YAÑI ŏlçov
  WINDOW: 3,             // oxirgi 3 ta ŏlçovdan baho (bitta sakraş keyiñilar bilan çiqib ketadi)
  MAX_SAMPLES: 8,
  BUDGET_MS: 15000,      // birinçi ŏlçovdan keyin barqarorlaşişni kutiş çegarasi
  NEXT_WAIT_MS: 4000,
  STALL_MS: 6000,        // şunça vaqt YAÑI ŏlçov kelmasa — kutmasdan yakunlaymiz
};

const valid = (f) => f && Number.isFinite(f.lat) && Number.isFinite(f.lng) && !(f.lat === 0 && f.lng === 0);

/** Holat: xato U (m) → 'ok' | 'weak' | 'poor'. */
export function qualityOf(U, cfg = ONCE) {
  if (!Number.isFinite(U)) return 'poor';
  if (U <= cfg.GOOD_ACC_M) return 'ok';
  return U <= cfg.USABLE_ACC_M ? 'weak' : 'poor';
}

/**
 * source: { first(): Promise<fix>, next(ms): Promise<fix|null> } (fix = { lat, lng, accuracy, ts? }) — lib/gpsSource.js.
 * first() xato otsa (ruxsat yŏq, signal yŏq ...) — şu xato yuqoriga chiqadi.
 * onUpdate({ pos, U, n }) — jarayon davomida (xarita markeri va "aniqlanmoqda ±X m" yozuvi uçun).
 * Qaytaradi: { state, pos: {lat,lng}, U, n } yoki null (bekor qiliñan).
 */
export async function collectStableFix({ source, onUpdate, isCancelled = () => false, now = Date.now, cfg = ONCE }) {
  const all = [];
  let lastAdd = now();
  const add = (f) => {
    if (!valid(f)) return false;
    // Aynan bir xil qiymat (kesh / birinçi va oqimniñ birinçi javobi) — YAÑI ŏlçov emas
    if (all.slice(-3).some((p) => p.lat === f.lat && p.lng === f.lng && p.accuracy === f.accuracy)) return false;
    all.push(f);
    lastAdd = now();
    return true;
  };

  const f0 = await source.first();
  if (isCancelled()) return null;
  if (!add(f0)) throw Object.assign(new Error('Qurilma notŏğri koordinata qaytardi'), { code: 'unavailable' });
  const t0 = now();

  for (;;) {
    const est = estimate(all.slice(-cfg.WINDOW), GPS);
    const out = (state) => ({ state, pos: est.pos, U: est.U, n: all.length });

    if (all.length >= cfg.MIN_SAMPLES && est.U <= cfg.GOOD_ACC_M) return out('ok');

    const elapsed = now() - t0;
    const stalled = now() - lastAdd >= cfg.STALL_MS;
    if (all.length >= cfg.MAX_SAMPLES || elapsed >= cfg.BUDGET_MS || stalled) return out(qualityOf(est.U, cfg));

    onUpdate?.({ pos: est.pos, U: est.U, n: all.length });
    const fix = await source.next(Math.min(cfg.NEXT_WAIT_MS, cfg.BUDGET_MS - elapsed, Math.max(500, cfg.STALL_MS - (now() - lastAdd))));
    if (isCancelled()) return null;
    if (fix) add(fix);
  }
}
