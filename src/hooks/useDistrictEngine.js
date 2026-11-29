import { useCallback, useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/api';
import { useI18n } from '@/i18n';
import { useDistrict, useDistrictMeta } from '@/store/district';
import { useDeviceLocation } from '@/store/deviceLocation';
import { DISTRICT_SELECTOR_ENABLED, DISTRICT_AUTO_DETECT_ENABLED } from '@/lib/districtFlags';
import { activeCatalogDistrict, CATALOG_QUERY_PREFIXES } from '@/lib/catalogDistrict';
import { createDistrictTracker, fixProblem, coarseAccept, DEFAULTS } from '@/lib/districtSwitch';
import { createFixSource } from '@/lib/gpsSource';
import { getCurrentPosition, watchFixes } from '@/lib/location';
import { locationPermissionState } from '@/lib/locationPermission';
import { probeAccess, coarsePosition, classifyError } from '@/lib/geoService';
import { quickPosition } from '@/lib/quickFix';

/*
 * ═══ TUMAN DVIGATELI (App'da BIR MARTA) ═══
 *  1) /districts metama'lumoti (server flaglari) — yŏq bŏlsa heç narsa qilinmaydi (eski xatti-harakat).
 *  2) Faol tuman (katalog uçun) ŏzgarsa — katalog sŏrovlari bekor qilinib, qayta yuklanadi (kursor ham noldan).
 *  3) AUTO rejim: ruxsat ALLAQAÇON berilgan bŏlsa — ilova oçilganda / qaytganda (resume) / 10 daqiqada bir
 *     2–3 ta ŏlçov olinadi va server orqali tekşiriladi (lib/districtSwitch.js: 2 ta işonçli ŏlçov, gisterezis).
 *     Boşqa oqimlar (manzil GPS tekşiruvi, "Hozirgi joyim") olgan nuqtalar ham işlatiladi — qŏşimça GPS yŏq.
 *     MANUAL rejimda GPS umuman ishlatilmaydi. Doimiy (yuqori çastotali) kuzatuv yŏq; fon rejimida işlaş va'da qilinmaydi.
 *  Eski javob yañisini bosib ketmaydi (seq), xato bŏlsa qayta uriniş bŏroni yŏq (keyingi trigger kutiladi).
 */
const MIN_CHECK_GAP_MS = 60_000;
const READ_GAP_MS = 4000;

export function useDistrictEngine() {
  const qc = useQueryClient();
  const { lang } = useI18n();
  const meta = useDistrictMeta((s) => s.meta);
  const activeId = useDistrict((s) => s.activeDistrictId);
  const mode = useDistrict((s) => s.selectionMode);
  const tracker = useRef(null);
  const seq = useRef(0);
  const busy = useRef(false);
  const lastCheck = useRef(0);
  const runGen = useRef(0);
  const sourceRef = useRef(null);

  // 1) Server metama'lumoti
  useEffect(() => {
    if (!DISTRICT_SELECTOR_ENABLED) return undefined;
    let alive = true;
    api.getDistricts().then((r) => {
      if (!alive) return;
      const m = r?.boundaries && Array.isArray(r.boundaries.supported) ? r.boundaries : null;
      useDistrictMeta.getState().setMeta(m, Array.isArray(r?.districts) ? r.districts : []);
      if (m) useDistrict.getState().dropUnsupported(m.supported);
    }).catch(() => { /* server eski/ŏchiq — tanlagiç kŏrinmaydi */ });
    return () => { alive = false; };
  }, []);

  // 2) Katalog tumani ŏzgarsa — katalog keşlari tozalanib qayta yuklanadi (Pop keşi Çust'ga çiqmaydi)
  const effective = DISTRICT_SELECTOR_ENABLED && meta?.catalogFilterEnabled && activeId && meta.supported?.includes(activeId) ? activeId : null;
  const prevEffective = useRef(effective);
  useEffect(() => {
    if (prevEffective.current === effective) return;
    prevEffective.current = effective;
    for (const queryKey of CATALOG_QUERY_PREFIXES) {
      qc.cancelQueries({ queryKey }).finally(() => qc.resetQueries({ queryKey }));
    }
  }, [effective, qc]);

  const autoOn = DISTRICT_AUTO_DETECT_ENABLED && !!meta?.autoDetect?.enabled;
  if (autoOn && !tracker.current) {
    tracker.current = createDistrictTracker({
      current: useDistrict.getState().lastAutoDetectedDistrictId,
      minAccuracyMeters: meta.autoDetect.minAccuracyMeters ?? DEFAULTS.minAccuracyMeters,
      confirmations: Math.max(2, meta.autoDetect.confirmationReadings ?? DEFAULTS.confirmations),
    });
  }

  /** Bitta ŏlçovni qayta işlaş (server → tracker). */
  const processFix = useCallback(async (fix) => {
    const tr = tracker.current;
    if (!tr) return null;
    const problem = fixProblem(fix, { minAccuracyMeters: meta?.autoDetect?.minAccuracyMeters ?? DEFAULTS.minAccuracyMeters });
    // Past aniqlik (sovuq GPS'da birinçi ŏlçov kŏpinça 100 m+): tekşiruv TŎXTAMAYDI — aniqroq ŏlçov kutiladi
    if (problem) { useDistrict.getState().setStatus(problem === 'LOW_ACCURACY' ? 'low_accuracy' : 'idle', true); return { status: 'ignored' }; }
    if (!tr.shouldResolve(fix)) return { status: 'skipped' };
    const my = ++seq.current;
    try {
      const res = await api.resolveDistrict(fix.lat, fix.lng, { lang });
      if (my !== seq.current) return null;                       // eskirgan javob
      const out = tr.step(fix, res?.data);
      const st = useDistrict.getState();
      if (out.switched || (out.status === 'same' && out.districtId)) st.applyAuto(out.districtId, res?.data?.boundaryVersion);
      st.setStatus(out.status.startsWith('kept:') ? (out.status.includes('OUTSIDE') ? 'outside' : 'uncertain') : 'idle', st.isResolving);
      return out;
    } catch {
      if (my === seq.current) useDistrict.getState().setStatus('error');
      return null;
    }
  }, [lang, meta]);

  /**
   * 2–3 ta ŏlçov oladi (interactive — mijoz tugmani bosgan: ruxsat sŏralişi mumkin).
   * Mijoz bosganda fonda ketayotgan tekşiruv TŎXTATILADI (GPS oqimi yopiladi) va yañisi boşlanadi —
   * tugma "kutib qolmaydi" va eski tekşiruv natijasi yañisini bosib ketmaydi.
   */
  const checkNow = useCallback(async ({ interactive = false } = {}) => {
    if (!tracker.current) return;
    if (busy.current && !interactive) return;
    if (!interactive && Date.now() - lastCheck.current < MIN_CHECK_GAP_MS) return;
    if (!interactive && useDistrict.getState().selectionMode !== 'auto') return;
    if (busy.current && interactive) { sourceRef.current?.close(); seq.current += 1; }
    const myRun = ++runGen.current;
    const alive = () => runGen.current === myRun;
    if (!interactive) {
      const perm = await locationPermissionState();
      if (!alive()) return;
      if (perm !== 'granted') { useDistrict.getState().setStatus(perm === 'denied' ? 'denied' : 'no_permission'); return; }
    }
    busy.current = true; lastCheck.current = Date.now();
    useDistrict.getState().setStatus('checking', true);
    const source = createFixSource();
    sourceRef.current = source;
    const startedAt = Date.now();
    try {
      let fix = await source.first();
      let lastStatus = null; let freshUsed = 0; let lastAt = null;
      // Mijoz bosganda: qurilma keşidagi ESKI nuqta (maximumAge) emas, faqat bosilgandan keyiñi yañi ŏlçovlar
      // Aniq GPS bosqiçi vaqt bilan çeklañan: past aniqlik davom etsa — zaxira (tarmoq) bosqiçiga ŏtamiz
      for (let i = 0; i < 7 && fix && alive() && Date.now() - startedAt < HIGH_ACCURACY_BUDGET_MS; i += 1) {
        const f = { lat: fix.lat, lng: fix.lng, accuracy: fix.accuracy, at: fix.ts ?? Date.now() };
        const cachedOld = interactive && Number.isFinite(f.at) && f.at < startedAt - 1000;
        if (!cachedOld) {
          useDeviceLocation.getState().set(f);
          const out = await processFix(f);
          if (!alive() || !out) break;
          lastStatus = out.status; lastAt = f.at;
          // tasdiqlandi / ŏşa / noaniq — yetarli; 'pendinğ — ikkinçi ŏlçov kerak; 'skipped' (siljimagan) — fonda tŏxtaymiz
          if (out.status !== 'pending' && out.status !== 'ignored' && !(interactive && out.status === 'skipped')) break;
        }
        // Nomzod kutilayotgan bŏlsa kŏp kutmaymiz (ikkinchi ŏlçov ≥1,5 s keyin yetarli) — birinçi aniqlaş tez bŏlsin
        fix = await source.next(lastStatus === 'pending' ? 50 : READ_GAP_MS + 2000);   // navbatda tayyor nuqta bŏlsa — darhol
        /*
         * Qimirlamay turgan telefonda GPS oqimi yañi nuqta bermasligi mumkin — 1 ta ŏlçov bilan tuman heç qaçon
         * tasdiqlanmay qolardi. Nomzod kutilayotgan bŏlsa: BIR MARTA yañi (keshsiz) ŏlçov sŏraymiz.
         */
        if (!fix && freshUsed < 2 && (lastStatus === 'pending' || lastStatus === 'ignored') && alive()) { freshUsed += 1; fix = await freshFix(READ_GAP_MS + 4000, lastAt); }
      }
      // Heç bitta ŏlçov kelmagan bŏlsa — bu muvaffaqiyat EMAS ('idle' emas): oyna/zaxira uriniş uçun 'error'
      if (alive() && useDistrict.getState().autoStatus === 'checking') useDistrict.getState().setStatus(lastStatus === null ? 'error' : lastStatus === 'ignored' ? 'low_accuracy' : 'idle');
    } catch (e) {
      const st = await classifyError(e);   // denied | services_off | error
      if (alive()) useDistrict.getState().setStatus(st);
    } finally {
      source.close();
      if (alive()) {
        busy.current = false;
        sourceRef.current = null;
        useDistrict.getState().setStatus(useDistrict.getState().autoStatus, false);
      }
    }
  }, [processFix]);

  /**
   * ZAXIRA: pastroq aniqlik (tarmoq bŏyiça joy). Server `acc` bilan butun doirani tekşiradi; faqat doira bitta
   * tuman içida bŏlsa qŏllanadi (coarseAccept). Aks holda 'low_accuracy' — notŏğri tuman tanlanmaydi.
   */
  const coarseCheck = useCallback(async () => {
    const tr = tracker.current;
    if (!tr) return;
    const myRun = ++runGen.current;
    const alive = () => runGen.current === myRun;
    useDistrict.getState().setStatus('checking', true);
    let status = 'error';
    try {
      const fix = await coarsePosition(10_000);
      if (!alive()) return;
      if (fix) {
        const res = await api.resolveDistrict(fix.lat, fix.lng, { lang, acc: fix.accuracy });
        if (!alive()) return;
        const id = coarseAccept(fix, res?.data);
        if (id) {
          tr.setCurrent(id);
          useDistrict.getState().applyAuto(id, res?.data?.boundaryVersion);
          status = 'idle';
        } else {
          status = res?.data?.reason === 'OUTSIDE_COVERAGE' && Number(res?.data?.bufferMeters) >= Number(fix.accuracy) ? 'outside' : 'low_accuracy';
        }
      }
    } catch (e) {
      status = await classifyError(e);
    }
    if (alive()) useDistrict.getState().setStatus(status, false);
  }, [lang]);

  /**
   * TEZ ANIQLAŞ (bitta qadam): aniq GPS + tarmoq (Wi-Fi/uyali) PARALLEL (lib/quickFix → fixCollector) → server `acc`
   * bilan tekşiradi: butun aniqlik doirasi bitta tuman içida bŏlsa — DARHOL qŏllanadi (2–5 s; avval 9–25 s edi).
   * Qaytaradi: 'applied' | 'outside' | 'refine' (chegara/eski server — aniq GPS bilan aniqlaştiriş kerak) | holat ('denied'...).
   * Koordinatalar log qilinmaydi.
   */
  const quickDetect = useCallback(async ({ alive }) => {
    const tr = tracker.current;
    if (!tr) return 'refine';
    let fix;
    try {
      fix = await quickPosition();
    } catch (e) {
      return classifyError(e);   // denied | services_off | error
    }
    if (!alive()) return null;
    const f = { lat: fix.lat, lng: fix.lng, accuracy: fix.accuracy, at: Date.now() };
    useDeviceLocation.getState().set(f);
    let data = null;
    try {
      data = (await api.resolveDistrict(f.lat, f.lng, { lang, acc: Number.isFinite(f.accuracy) ? Math.min(f.accuracy, 3000) : undefined }))?.data;
    } catch { return 'error'; }
    if (!alive()) return null;
    const id = coarseAccept(f, data);
    if (id) {
      tr.setCurrent(id);
      useDistrict.getState().applyAuto(id, data?.boundaryVersion);
      return 'applied';
    }
    // Aniq taşqarida: doira butunlay qamrovdan taşqarida (yoki aniq GPS bilan ŏlçañan)
    const buf = Number(data?.bufferMeters);
    if (data?.reason === 'OUTSIDE_COVERAGE' && ((Number.isFinite(buf) && buf >= f.accuracy) || f.accuracy <= DEFAULTS.minAccuracyMeters)) return 'outside';
    if (data?.reason === 'BOUNDARY_UNCERTAIN' && f.accuracy <= DEFAULTS.minAccuracyMeters) return 'uncertain';
    return 'refine';
  }, [lang]);

  /**
   * TŎLIQ AVTOMATIK KETMA-KETLIK (ochilishda — splash bilan parallel, «Men turgan joyni aniqlaş», oynadagi tugma,
   * sozlamalardan qaytganda):
   *   1) GPS ŏçiq bŏlsa — darhol 'services_off' (ogohlantirish oynasi → sozlamalar);
   *   2) TEZ: GPS + tarmoq parallel, server doirani tasdiqlasa darhol qŏllanadi;
   *   3) çegaraga yaqin / eski server: aniq GPS (2 ŏlçov bilan tasdiq, ≤9 s) → bŏlmasa yana bir marta → tarmoq zaxirasi.
   * Ruxsat rad etilsa — qayta urinişlar YŎQ. Har bir natija holatda aks etadi (jim tugaş yŏq):
   *   'idle' (tuman qŏyildi) | 'outside' | 'uncertain' | 'denied' | 'no_permission' | 'services_off' | 'low_accuracy' | 'error'.
   */
  const fullCheck = useCallback(async ({ interactive = true, stopped = () => false } = {}) => {
    // `stopped` — çaqiruvçi bekor qiliñan bŏlsa (effekt tozalandi) ketma-ketlik davom etmaydi va yañi tekşiruvni buzmaydi
    const off = () => stopped() || useDistrict.getState().selectionMode !== 'auto';
    if (!tracker.current || off()) return;
    const myRun = ++runGen.current;
    const alive = () => runGen.current === myRun && !off();
    useDistrict.getState().setStatus('checking', true);
    const pr = await probeAccess();
    if (!alive()) return;
    if (pr.services === 'off') { useDistrict.getState().setStatus('services_off', false); return; }

    const q = await quickDetect({ alive });
    if (!alive() || q === null) return;
    if (q === 'applied') { useDistrict.getState().setStatus('idle', false); return; }
    if (q !== 'refine') { useDistrict.getState().setStatus(q, false); return; }

    // Aniqlaştiriş: aniq GPS bilan (eski, qat'iy yŏl)
    const st = () => useDistrict.getState().autoStatus;
    await checkNow({ interactive: true });
    if (off()) return;
    if (st() === 'error') {
      useDistrict.getState().setStatus('checking', true);
      await new Promise((r) => setTimeout(r, 1500));
      if (off()) return;
      await checkNow({ interactive: true });
      if (off()) return;
    }
    if (st() === 'error' || st() === 'low_accuracy') await coarseCheck();
  }, [checkNow, coarseCheck, quickDetect]);

  // 3) Triggerlar: oçiliş, resume, 10 daqiqalik yañilaş (faqat kŏrinib turganda), boşqa oqimlardan kelgan nuqtalar
  useEffect(() => {
    if (!autoOn || mode !== 'auto') return undefined;
    /*
     * OÇILIŞ (splash bilan parallel — dvigatel splash ostida çiziladi, splash'ni KUTTIRMAYDI):
     *   ruxsat bor        → jim tekşiruv;
     *   ruxsat sŏralmagan → tizim oynasi DARHOL kŏrsatiladi (egasi qarori, 2026-11; CLAUDE.md 2/6-qoida istisnosi),
     *                        lekin 24 soatda kŏpi bilan BIR MARTA (iOS "bir marta ruxsat" keyiñi kunlari qayta sŏraydi);
     *   rad etilgan       → sŏralmaydi; oxirgi saqlañan tuman / qŏlda tanlaş ishlaydi.
     * Qŏlda tanlañan rejimda (mode !== 'autŏ) bu effekt umuman işlamaydi — qŏlda tanlov doim ustun.
     */
    let cancelled = false;
    (async () => {
      const perm = await locationPermissionState();
      if (cancelled) return;
      const stopped = () => cancelled;
      if (perm === 'granted') { await fullCheck({ stopped }); return; }
      if ((perm === 'prompt' || perm === 'unknown') && startupAskAllowed()) { markStartupAsk(); await fullCheck({ stopped }); return; }
      if (perm === 'denied') { useDistrict.getState().setStatus('denied'); return; }
      // Sŏraş vaqti emas (24 soat) — lekin GPS ŏçiq bŏlsa şuni bildiramiz (oyna tŏğri sababni kŏrsatsin)
      const pr = await probeAccess();
      if (!cancelled) useDistrict.getState().setStatus(pr.services === 'off' ? 'services_off' : 'no_permission');
    })();
    const onVis = () => { if (document.visibilityState === 'visible') checkNow(); };
    document.addEventListener('visibilitychange', onVis);
    const timer = setInterval(() => { if (document.visibilityState === 'visible') checkNow(); }, DEFAULTS.refreshMs);
    const unsub = useDeviceLocation.subscribe((s, prev) => {
      if (s.fix && s.fix !== prev.fix && !busy.current) processFix(s.fix);
    });
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVis); clearInterval(timer); unsub();
      runGen.current += 1; sourceRef.current?.close(); sourceRef.current = null; busy.current = false;   // GPS oqimi qolib ketmasin
    };
  }, [autoOn, mode, checkNow, fullCheck, processFix]);

  return { checkNow, fullCheck, autoOn };
}

/**
 * Bitta YAÑI ŏlçov (avvalgisidan kamida minGapMs keyin): yañi kuzatuv (maximumAge 0) VA getCurrentPosition PARALLEL;
 * vaqt belgisi avvalgi ŏlçovdan keyiñi BIRINÇI natija olinadi (keshdagi eski nuqta ikkinçi tasdiq bŏlmaydi).
 * Qaytaradi: fix | null. Kuzatuv albatta yopiladi (batareya).
 */
async function freshFix(timeoutMs, prevAt) {
  await new Promise((r) => setTimeout(r, DEFAULTS.minGapMs + 200));
  return new Promise((resolve) => {
    let stop = null; let done = false; let pending = 2;
    const ctl = new AbortController();
    const finish = (v) => {
      if (done) return; done = true; clearTimeout(t); ctl.abort();
      try { stop?.(); } catch { /* */ }
      resolve(v);
    };
    const offer = (f) => {
      const fix = f ? { ...f, ts: f.ts ?? Date.now() } : null;
      if (fix && (!Number.isFinite(prevAt) || fix.ts > prevAt + 1000)) return finish(fix);
      pending -= 1; if (pending <= 0) finish(null);
    };
    const t = setTimeout(() => finish(null), timeoutMs);
    try { stop = watchFixes((f) => offer(f), () => offer(null)); } catch { offer(null); }
    if (done) { try { stop?.(); } catch { /* */ } }
    getCurrentPosition({ signal: ctl.signal }).then(offer, () => offer(null));
  });
}

const HIGH_ACCURACY_BUDGET_MS = 9000;

/** Oçilişdagi GPS sŏrovi: 24 soatda kŏpi bilan bir marta (localStorage bŏlmasa — sessiyada bir marta). */
const ASK_KEY = 'lokma-district-gps-asked-at';
const ASK_GAP_MS = 24 * 60 * 60 * 1000;
let askedThisSession = false;
export function startupAskAllowed(now = Date.now()) {
  if (askedThisSession) return false;
  try {
    const at = Number(localStorage.getItem(ASK_KEY));
    return !(Number.isFinite(at) && at > 0 && now - at < ASK_GAP_MS);
  } catch { return true; }
}
function markStartupAsk(now = Date.now()) {
  askedThisSession = true;
  try { localStorage.setItem(ASK_KEY, String(now)); } catch { /* xususiy rejim — sessiya bayroği yetarli */ }
}

/** Header komponentlari uçun: dvigatelniñ "hozir tekşir" funksiyasiga kiriş (App'dagi yagona nusxa). */
let engineCheck = null;
export const requestDistrictCheck = (opts) => engineCheck?.(opts);

/** App içida BIR MARTA çiziladi (hech narsa kŏrsatmaydi). Flag ŏçiq bŏlsa — hook içida heç narsa qilinmaydi. */
export function DistrictEngine() {
  const { fullCheck } = useDistrictEngine();
  useEffect(() => { engineCheck = fullCheck; return () => { if (engineCheck === fullCheck) engineCheck = null; }; }, [fullCheck]);
  return null;
}
export { activeCatalogDistrict };
