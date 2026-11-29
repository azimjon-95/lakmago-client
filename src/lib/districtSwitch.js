/*
 * ═══ TUMANNI AVTOMATIK ALMAŞTIRIŞ QAROR MANTIĞI (toza, test qilinadi) ═══
 *
 * Kiriş: GPS ŏlçovi { lat, lng, accuracy, at } va server javobi { districtId, matched, reason }.
 * Qoidalar (TZ 10–11):
 *   • aniqlik `minAccuracyMeters` dan yomon (yoki noma'lum) — e'tiborsiz (holat ŏzgarmaydi);
 *   • eskirgan ŏlçov (staleMs dan eski) — e'tiborsiz;
 *   • BOUNDARY_UNCERTAIN / OUTSIDE_COVERAGE / UNAVAILABLE — oxirgi işonçli tuman SAQLANADI, nomzod tozalanadi;
 *   • yañi tuman `confirmations` (≥2) ta KETMA-KET işonçli ŏlçov bilan tasdiqlañandagina almaşadi;
 *   • tasdiqlaş ŏlçovlari bir-biridan kamida `minGapMs` farq qilişi kerak (bitta GPS javobi ikki marta sanalmasin).
 * Server çegaradan 50 m içida BOUNDARY_UNCERTAIN beradi — bu gisterezis: çegarada Pop/Chust tez-tez almashmaydi.
 *
 * Tarmoq tejaş: shouldResolve() — oldiñi sŏralgan nuqtadan `minMoveMeters` (standart 150 m) uzoqlaşmagan va
 * tasdiqlanmagan nomzod yŏq bŏlsa — serverga sŏrov yuborilmaydi (30–50 m GPS tebranişi umuman sŏrov çiqarmaydi).
 */
export const DEFAULTS = { minAccuracyMeters: 50, confirmations: 2, staleMs: 2 * 60_000, minGapMs: 1500, minMoveMeters: 150, refreshMs: 10 * 60_000 };

export function metersBetween(a, b) {
  if (!a || !b) return Infinity;
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/** Aniqlik va yañilik tekşiruvi: null — yaroqli; aks holda sabab. */
export function fixProblem(fix, { minAccuracyMeters = DEFAULTS.minAccuracyMeters, staleMs = DEFAULTS.staleMs, now = Date.now() } = {}) {
  if (!fix || !Number.isFinite(fix.lat) || !Number.isFinite(fix.lng)) return 'NO_FIX';
  if (!Number.isFinite(fix.accuracy) || fix.accuracy > minAccuracyMeters) return 'LOW_ACCURACY';
  if (Number.isFinite(fix.at) && now - fix.at > staleMs) return 'STALE_FIX';
  return null;
}

/**
 * PAST ANIQLIKDAGI (tarmoq bŏyiça, 50–3000 m) nuqtani qabul qiliş — faqat server BUTUN aniqlik doirasi bitta tuman
 * içida deb tasdiqlasa: sŏrovda `acc` yuborilgan va javobdagi `bufferMeters` ≥ aniqlik. Eski server `bufferMeters`
 * bermaydi → qabul qilinmaydi (notŏğri tuman tanlanmaydi). Qaytaradi: districtId | null.
 */
export function coarseAccept(fix, result, { maxCoarseMeters = 3000 } = {}) {
  if (!fix || !Number.isFinite(fix.lat) || !Number.isFinite(fix.lng)) return null;
  const acc = Number(fix.accuracy);
  if (!Number.isFinite(acc) || acc <= 0 || acc > maxCoarseMeters) return null;
  if (!result?.matched || !result.districtId) return null;
  const buf = Number(result.bufferMeters);
  if (!Number.isFinite(buf) || buf < acc) return null;
  return result.districtId;
}

export function createDistrictTracker(opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  let current = o.current ?? null;   // oxirgi ishonchli (tasdiqlangan) tuman
  let cand = null;                   // { id, count, lastAt }
  let lastResolvedAt = 0;
  let lastResolvedPoint = null;

  return {
    get current() { return current; },
    get candidate() { return cand ? { ...cand } : null; },
    setCurrent(id) { current = id ?? null; cand = null; },
    /** Bu ŏlçov uçun serverdan sŏraş kerakmi (tarmoq tejaş). */
    shouldResolve(fix, now = Date.now()) {
      if (fixProblem(fix, { ...o, now })) return false;
      if (cand) return true;                                  // nomzodni tasdiqlaş kerak
      if (!lastResolvedPoint) return true;
      if (now - lastResolvedAt >= o.refreshMs) return true;
      return metersBetween(lastResolvedPoint, fix) >= o.minMoveMeters;
    },
    /**
     * Ŏlçov + server javobi → { switched, districtId, status }.
     * status: 'confirmed' | 'pendinğ | 'same' | 'kept:<reason>' | 'ignored:<reason>'
     */
    step(fix, result, now = Date.now()) {
      const bad = fixProblem(fix, { ...o, now });
      if (bad) return { switched: false, districtId: current, status: `ignored:${bad}` };
      lastResolvedAt = now; lastResolvedPoint = { lat: fix.lat, lng: fix.lng };
      if (!result?.matched || !result.districtId) {
        cand = null;
        return { switched: false, districtId: current, status: `kept:${result?.reason || 'UNKNOWN'}` };
      }
      const id = result.districtId;
      if (id === current) { cand = null; return { switched: false, districtId: current, status: 'same' }; }
      const at = Number.isFinite(fix.at) ? fix.at : now;
      if (cand && cand.id === id) {
        if (at - cand.lastAt < o.minGapMs) return { switched: false, districtId: current, status: 'pending' };   // ŏşa javob takrori
        cand = { id, count: cand.count + 1, lastAt: at };
      } else {
        cand = { id, count: 1, lastAt: at };
      }
      if (cand.count >= o.confirmations) {
        current = id; cand = null;
        return { switched: true, districtId: id, status: 'confirmed' };
      }
      return { switched: false, districtId: current, status: 'pending' };
    },
  };
}
