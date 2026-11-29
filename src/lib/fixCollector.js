/*
 * ═══ TEZ JOYLAŞUV: BIR NEÇA MANBADAN EÑ YAXŞI NUQTA (toza mantiq, platformaga boğliq emas) ═══
 *
 * MUAMMO (mijozlar şikoyati): «Joylaşuvni avtomatik aniqlaş» 15–25 s «Aniqlanmoqda...» bŏlib turardi.
 *   • Brauzer kuzatuvi aniqlik ≤ 20 m bŏlgunça TŎLIQ 15 s kutardi. Bino içida GPS heç qaçon 20 m ga yetmaydi —
 *     demak bino içida HAR DOIM 15 s.
 *   • Faqat aniq GPS sŏralardi (enableHighAccuracy). Bino içida u umuman javob bermasa — xato, garçi telefon
 *     Wi-Fi/uyali tarmoq bŏyiça joyni 1–2 s da bera olsa ham.
 *   • Telegram'da avval Telegram (8 s gaça), keyin brauzer (15 s) — KETMA-KET.
 *
 * YEÇIM: manbalar PARALLEL işlaydi (aniq GPS kuzatuvi + tarmoq bŏyiça tezkor joy [+ ruxsat berilgan Telegram]),
 * eñ aniq nuqta saqlanadi va yetarli bŏlişi bilan TŎXTAYMIZ:
 *   aniqlik ≤ EXCELLENT_M (30 m)  → darhol;
 *   aniqlik ≤ PRECISE_M (80 m)    → yana SETTLE_PRECISE_MS kutib (GPS aniqlaştirsa — yaxşiroq), keyin;
 *   har qanday birinçi nuqta     → SETTLE_ANY_MS içida yaxşilanmasa ham şu (bino içi: tarmoq bŏyiça joy) —
 *                                   çaqiruvçi aniq bŏlmagan joyni XARITADA tasdiqlatadi (notŏğri manzil ketmaydi);
 *   heç nuqta yŏq               → TOTAL_MS (sovuq GPS oçiq havoda) → xato.
 * Ruxsat rad etilsa — darhol 'denied'. Barça manbalar xato bersa — darhol (kutib ŏtirmaymiz).
 *
 * Bu fayl heç narsa import qilmaydi — Node'da sun'iy vaqt bilan sinaladi (tests/fixCollector.test.mjs).
 * Koordinatalar log qilinmaydi va diskka yozilmaydi (faqat xotirada, ilova yopilsa yŏqoladi).
 */
export const FIX = {
  EXCELLENT_M: 30,
  PRECISE_M: 80,
  SETTLE_PRECISE_MS: 1500,
  SETTLE_ANY_MS: 4000,
  TOTAL_MS: 15000,
};

export class FixError extends Error {
  constructor(code, message = code) { super(message); this.name = 'FixError'; this.code = code; }
}

const validFix = (f) => f && Number.isFinite(f.lat) && Number.isFinite(f.lng)
  && Math.abs(f.lat) <= 90 && Math.abs(f.lng) <= 180 && !(f.lat === 0 && f.lng === 0);
const accOf = (f) => (Number.isFinite(f?.accuracy) ? f.accuracy : Infinity);

/**
 * @param {Array<(onFix:(f)=>void, onErr:(kind:'denied'|'other')=>void) => (()=>void)|void>} sources
 *        Har biri işga tuşadi va tŏxtatiş funksiyasini qaytaradi.
 * @param {{ initial?: object, signal?: AbortSignal, cfg?: typeof FIX, timers?: {set,clear,now} }} opts
 * @returns {Promise<{lat,lng,accuracy}>}  rad: FixError code 'denied' | 'timeout' | 'unavailable'
 */
export function collectFix(sources, { initial = null, signal, cfg = FIX, timers } = {}) {
  const T = timers || { set: (fn, ms) => setTimeout(fn, ms), clear: (id) => clearTimeout(id), now: () => Date.now() };
  return new Promise((resolve, reject) => {
    let best = null;
    let done = false;
    let deadline = Infinity;
    let timer = null;
    let denied = false;
    const failed = new Set();
    const stops = [];

    const finish = (err) => {
      if (done) return;
      done = true;
      if (timer !== null) T.clear(timer);
      for (const s of stops) { try { s?.(); } catch { /* */ } }
      if (best) {
        const out = { lat: best.lat, lng: best.lng, accuracy: Number.isFinite(best.accuracy) ? best.accuracy : null };
        if (best.source) out.source = best.source;
        resolve(out);
      } else reject(err || new FixError(denied ? 'denied' : 'timeout'));
    };
    const arm = (ms) => {
      const at = T.now() + ms;
      if (at >= deadline) return;
      deadline = at;
      if (timer !== null) T.clear(timer);
      timer = T.set(() => finish(), Math.max(0, ms));
    };
    const consider = (f) => {
      if (done || !validFix(f)) return;
      const first = !best;
      if (!best || accOf(f) < accOf(best)) best = f;
      const a = accOf(best);
      if (a <= cfg.EXCELLENT_M) { finish(); return; }
      if (a <= cfg.PRECISE_M) arm(cfg.SETTLE_PRECISE_MS);
      if (first) arm(cfg.SETTLE_ANY_MS);
    };

    if (signal) {
      if (signal.aborted) { finish(new FixError('timeout', 'aborted')); return; }
      signal.addEventListener('abort', () => finish(new FixError('timeout', 'aborted')), { once: true });
    }

    sources.forEach((start, i) => {
      if (done) return;
      const onErr = (kind) => {
        if (done || failed.has(i)) return;
        failed.add(i);
        if (kind === 'denied') denied = true;
        if (denied && !best) { finish(new FixError('denied')); return; }
        if (failed.size >= sources.length) finish(new FixError(denied ? 'denied' : 'unavailable'));
      };
      try { stops.push(start(consider, onErr)); } catch { onErr('other'); }
    });

    if (!done) {
      consider(initial);   // masalan Telegram'dan kelgan taxminiy nuqta — manbalar uni faqat yaxşilaşi mumkin
      if (!done) arm(cfg.TOTAL_MS);
    }
    if (sources.length === 0 && !done) finish(new FixError('unsupported'));
  });
}

/* ═══ Oxirgi nuqta (faqat XOTIRADA) — qayta-qayta kutmaslik uçun ═══ */
let last = null;
/** Har qanday muvaffaqiyatli ŏlçovni eslab qoladi (tuman aniqlaş, manzil, kuzatuv — hammasi). */
export function rememberFix(f, now = Date.now()) {
  if (!validFix(f)) return;
  const acc = accOf(f);
  // Yañiroq yoki aniqroq bŏlsa almaştiramiz (2 daqiqadan eski aniq nuqta yañi noaniqdan ustun emas)
  if (!last || acc <= accOf(last) || now - last.at > 120_000) {
    last = { lat: f.lat, lng: f.lng, accuracy: Number.isFinite(f.accuracy) ? f.accuracy : null, at: now };
  }
}
/** maxAgeMs içida va aniqligi ≤ maxAccM bŏlgan oxirgi nuqta yoki null. */
export function recentFix(maxAgeMs, maxAccM = Infinity, now = Date.now()) {
  if (!last || now - last.at > maxAgeMs || accOf(last) > maxAccM) return null;
  return { lat: last.lat, lng: last.lng, accuracy: last.accuracy, at: last.at };
}
export function _resetFixMemory() { last = null; }
