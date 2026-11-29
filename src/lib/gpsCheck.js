/*
 * ═══ GPS ↔ SAQLAÑAN MANZIL: YUMŞOQ VA IŞONÇLI TEKŞIRUV ═══
 *
 * MAQSAD: mijozni asossiz bezovta QILMASLIK. GPS bir joyda turganda ham 20–50 m "tebranadi", birinçi ŏlçov
 * esa kŏpinça eski yoki past aniqlikda bŏladi. Şuniñ uçun:
 *
 *  1. Xulosa BITTA ŏlçovga tayanmaydi — takroriy (yangi) ŏlçovlar yiğiladi (oxirgi WINDOW tasi).
 *  2. Joylaşuv xatosi (U) hisobga olinadi: mijoz saqlañan manzildan faqat xatoni ayirgandan KEYIN ham
 *     FAR_BASE_M (100 m) dan uzoq bŏlsa "uzoq" hisoblanadi.  U = max(eng yaxşi aniqlik, TUŞUNTIRILMAGAN oğiş),
 *     oğiş = ŏlçovniñ ŏrtaça nuqtadan masofasi MINUS şu ŏlçovniñ ŎZ aniqligi (±100 m li nuqta aniq nuqtadan
 *     80 m çetda bŏlsa — bu normal, noaniqlik oşmaydi; ikkita aniq nuqta 200 m farq qilsa — oşadi).
 *     Misol: 50 m farq, ±20 m xato → ogohlantiriş YŎQ; 850 m farq, ±25 m → ogohlantirish.
 *  3. Aniqlik past bŏlsa — darhol xulosa çiqarilmaydi, koordinatalar BARQARORLAŞIŞI kutiladi (BUDGET_MS gaça).
 *  4. Ogohlantiriş uçun kamida 2 ta ŏlçov ALOHIDA-ALOHIDA "uzoq" kŏrsatişi kerak (bitta sakraş yetmaydi).
 *  5. Barqarorlaşmasa — "aniqlik past" (ogohlantirish emas) — mijoz baribir davom etişi mumkin.
 *
 * Bu fayl HEÇ NARSANI import qilmaydi (toza mantiq) — Node'da vaqtni sun'iy boşqarib sinaladi
 * (tests/gpsCheck.test.mjs). Haqiqiy GPS manbai: lib/gpsSource.js.
 */
export const GPS = {
  FAR_BASE_M: 100,     // xato ayirilgaç şunça uzoq bŏlsagina "uzoq" (yumshoq ogohlantiriş)
  BLOCK_M: 500,        // xato ayirilgaç şunça uzoq bŏlsa — MAJBURIY tanlov ("Qayerga yetkazamiz?") va aniqlik yaxşi bŏlişi şart
  GOOD_ACC_M: 50,      // şundan aniq bŏlsa ŏlçov barqaror deb olinadi
  USABLE_ACC_M: 100,   // şundan yomon bŏlsa xulosa çiqarilmaydi (faqat aniq uzoq bŏlsa)
  DEFAULT_ACC_M: 60,   // aniqlik berilmasa (ba'zi Telegram javoblari) — ŏrtaça taxmin
  WINDOW: 3,           // oxirgi 3 ta ŏlçov: bitta sakraş ("eskirgan") keyiñi ŏlçovlar bilan çiqib ketadi
  MAX_SAMPLES: 8,
  BUDGET_MS: 15000,    // birinçi ŏlçovdan keyin barqarorlaşişni kutiş çegarasi
  NEXT_WAIT_MS: 4000,  // keyiñi yañi ŏlçovni bir martalik kutiş
  STALL_MS: 6000,      // şunça vaqt YAÑI ŏlçov kelmasa (turğun tarmoq joylaşuvi) — kutmasdan yakunlaymiz
  SINGLE_FAR_M: 300,   // faqat BITTA ŏlçov oliñanda (GPS sekin) — xatodan keyin ham şunça uzoq bŏlsa
};

const rad = (d) => (d * Math.PI) / 180;

/** Ikki nuqta orasidagi geodezik masofa, metr. */
export function distanceM(a, b) {
  const R = 6371000;
  const dLat = rad(b.lat - a.lat); const dLng = rad(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

const valid = (f) => f && Number.isFinite(f.lat) && Number.isFinite(f.lng) && !(f.lat === 0 && f.lng === 0);
const accOf = (f, cfg) => (Number.isFinite(f.accuracy) && f.accuracy > 0 ? Math.max(f.accuracy, 3) : cfg.DEFAULT_ACC_M);

/**
 * Ŏlçovlar (oxirgi WINDOW tasi) → bitta baho: vaznli ŏrtaça nuqta (aniqroq ŏlçov oğirroq),
 * xato U = max(eng yaxşi aniqlik, tuşuntirilmagan oğiş): ŏlçovniñ ŏrtaçadan masofasi ŎZ aniqligidan
 * ortiq qismi. Past aniqlikdagi nuqta ŏz xatosi içida oğsa — bu noaniqlikni oshirmaydi.
 */
export function estimate(samples, cfg = GPS) {
  const s = samples.filter(valid);
  if (!s.length) return null;
  const w = s.map((f) => 1 / accOf(f, cfg) ** 2);
  const sw = w.reduce((a, b) => a + b, 0);
  const mean = {
    lat: s.reduce((a, f, i) => a + f.lat * w[i], 0) / sw,
    lng: s.reduce((a, f, i) => a + f.lng * w[i], 0) / sw,
  };
  const best = Math.min(...s.map((f) => accOf(f, cfg)));
  const spread = Math.max(...s.map((f) => Math.max(0, distanceM(f, mean) - accOf(f, cfg))));
  return { pos: mean, U: Math.max(best, spread), best, spread, n: s.length };
}

/**
 * Baho → holat.  far — xato ayirilgaç ham ≥ FAR_BASE_M uzoq;  lowacc — xato juda katta, xulosa yŏq;
 * ok — manzilda (≤ FAR_BASE_M va aniqlik yaxşi);  near — xato hisobga oliñanda ham ogohlantirişga yetmaydi.
 */
export function decide(d, U, cfg = GPS) {
  if (d - U >= cfg.FAR_BASE_M) return 'far';
  if (U > cfg.USABLE_ACC_M) return 'lowacc';
  return d <= cfg.FAR_BASE_M && U <= cfg.GOOD_ACC_M ? 'ok' : 'near';
}

/** Ogohlantiriş tasdiği: oxirgi ikki ŏlçovniñ HAR BIRI alohida (ŏz xatosi bilan) uzoq kŏrsatişi kerak. */
export function farConfirmed(samples, target, cfg = GPS) {
  const last = samples.filter(valid).slice(-2);
  return last.length >= 2 && last.every((f) => distanceM(f, target) - accOf(f, cfg) >= cfg.FAR_BASE_M);
}

/**
 * Tekshiruv.  source: { first(): Promise<fix>, next(ms): Promise<fix|null> }  (fix = { lat, lng, accuracy, ts? }).
 * first() xato otsa (ruxsat yŏq, signal yŏq ...) — şu xato yuqoriga chiqadi.
 * onUpdate(partial) — jarayon davomida (xarita markeri va "barqarorlaşmoqda" yozuvi uçun).
 * Qaytaradi: { state, d, U, pos, n } yoki null (bekor qiliñan).
 */
export async function runGpsCheck({ target, source, onUpdate, isCancelled = () => false, now = Date.now, cfg = GPS }) {
  const all = [];
  let lastAdd = now();
  const add = (f) => {
    if (!valid(f)) return false;
    // Aynan bir xil qiymat (kesh / birinçi va oqimniñ birinçi javobi / qayta sŏralgan eski nuqta) — YAÑI ŏlçov
    // EMAS: soxta "takroriy tasdiq" bŏlmasligi uçun vaqt belgisidan qat'i nazar hisobga olinmaydi.
    if (all.slice(-3).some((p) => p.lat === f.lat && p.lng === f.lng && p.accuracy === f.accuracy)) return false;
    all.push(f);
    lastAdd = now();
    return true;
  };
  const evaluate = () => {
    const win = all.slice(-cfg.WINDOW);
    const est = estimate(win, cfg);
    const d = distanceM(est.pos, target);
    return { ...est, d, state: decide(d, est.U, cfg), confirmed: farConfirmed(win, target, cfg), total: all.length };
  };

  const f0 = await source.first();
  if (isCancelled()) return null;
  if (!add(f0)) throw Object.assign(new Error('Qurilma notŏğri koordinata qaytardi'), { code: 'unavailable' });
  const t0 = now();

  for (;;) {
    const e = evaluate();
    const out = (state) => ({ state, d: e.d, U: e.U, pos: e.pos, n: e.total });

    // Erta chiqish: manzilda / barqaror / tasdiqlangan uzoq
    if (e.state === 'ok') return out('ok');
    if (e.state === 'far' && e.confirmed) return out('far');
    if (e.n >= 2 && e.U <= cfg.GOOD_ACC_M && e.state !== 'far' && e.state !== 'lowacc') return out(e.state);   // barqaror

    const elapsed = now() - t0;
    const stalled = now() - lastAdd >= cfg.STALL_MS;
    if (all.length >= cfg.MAX_SAMPLES || elapsed >= cfg.BUDGET_MS || stalled) {
      // Vaqt tugadi: tasdiqlanmagan "uzoq" → ogohlantirmaymiz (yumshoq). Faqat bitta ŏlçov bŏlib, u juda uzoq bŏlsa — uzoq.
      if (e.state === 'far') return out(e.total === 1 && e.d - e.U >= cfg.SINGLE_FAR_M ? 'far' : (e.U > cfg.USABLE_ACC_M ? 'lowacc' : 'near'));
      return out(e.state);
    }

    onUpdate?.({ state: 'checking', d: e.d, U: e.U, pos: e.pos, n: e.total, elapsed });
    const fix = await source.next(Math.min(cfg.NEXT_WAIT_MS, cfg.BUDGET_MS - elapsed, Math.max(500, cfg.STALL_MS - (now() - lastAdd))));
    if (isCancelled()) return null;
    if (fix) add(fix);
  }
}

/**
 * (HOZIR IŞLATILMAYDI — «Qayerga yetkazamiz?» qaror kartasi dizayni qaytarilgan; tŏliq dizayn: branch backup/address-far-decision.)
 * MAJBURIY TANLOV kerakmi: mijoz saqlañan manzildan ≥ BLOCK_M (500 m) uzoqda — GPS xatosi ayirilgandan KEYIN ham — va aniqlik
 * yetarli (≤ USABLE_ACC_M). Aniqlik past bŏlsa (tarmoq joylaşuvi 200+ m adaşadi) MAJBURLANMAYDI: tŏğri joydagi mijoz
 * soxta "uzoqdasiz" bilan tŏxtatilmasin. `res` — useAddressGpsCheck natijasi { state, d, acc|U }.
 */
export function isFarBlock(res, cfg = GPS) {
  if (!res || res.state !== 'far' || !Number.isFinite(res.d)) return false;
  const err = res.acc ?? res.U;
  return Number.isFinite(err) && err <= cfg.USABLE_ACC_M && res.d - err >= cfg.BLOCK_M;
}
