import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '@/api';
import { useI18n } from '@/i18n';
import { clientInfo, clientReady, isNativeApp } from '@/lib/clientInfo';
import {
  completeFlexible, decide, flexibleUpdate, immediateUpdate, openStore, readSnooze, storeInfo, writeSnooze,
} from '@/lib/appUpdate';
import {
  checkPending, clearPending, clearPolicyCache, createEventTracker, decidePolicy, errorCodeOf, markPending,
  normalizePolicy, policyFromLegacy, readPolicyCache, snoozeDaysFor, writePolicyCache,
  mergeStorePolicy, snoozeKeyOf, isCalmPath, noteInstalledVersion,
} from '@/lib/versionPolicy';
import { consumeUpdatePush, UPDATE_PUSH_EVENT } from '@/lib/promoPush';
import { applyIfIdle, checkLiveUpdate } from '@/lib/liveUpdate';
import { touchResume } from '@/lib/resumeState';
import { UpdateCard } from './UpdateCard';

/*
 * ═══ ILOVA YANGILANISHI — faqat native iOS / Android (TZ 2026-12) ═══
 * Manba: server GET /api/v1/app/version (lib/versionPolicy.js) — qaror serverda. Eski server (404) — zaxira:
 * lib/appUpdate.js decide() + /app/config. Jim OTA (veb-qism, lib/liveUpdate.js) har doim OLDIN.
 *
 * Oyna holatlari (bitta komponent, bitta animatsiya):
 *   optional / recommended — "Yangilash" + "Keyinroq" (faqat bosh sahifada; savat/to'lovda bezovta qilinmaydi)
 *   mandatory              — yopib bo'lmaydi, "Keyinroq" yo'q; hamma sahifada
 *   downloading            — Android: Google Play fonda yuklaydi, foiz ko'rsatiladi
 *   ready                  — "Qayta ishga tushirish"
 *   failed                 — "Qayta urinish" + "Do'konga o'tish"
 * iPhone: App Store ochiladi (Apple ruxsat bermaydi), qaytganda versiya qayta tekshiriladi → app_update_verified.
 * Har qanday xato — jim: ilova hech qachon shu sabab bilan to'xtamaydi; faqat serverda belgilangan minimal versiyadan
 * eskisi bloklanadi. Tekshiruv: ochilganda, fondan qaytganda (majburiy — har safar, qolgani 6 soatda bir), internet qaytganda.
 */
const FIRST_CHECK_MS = 2500;
// 2026-12: 6 soat → 30 daqiqa — yangi versiya chiqqanda mijoz ilovaga qaytgan zahoti bilsin
const SOFT_EVERY_MS = 30 * 60_000;
const tracker = createEventTracker((batch) => api.postUpdateEvents(batch));

export function AppUpdate() {
  const { t, lang } = useI18n();
  const location = useLocation();
  const [view, setView] = useState(null);            // { kind: optional|recommended|mandatory, policy }
  const [phase, setPhase] = useState('idle');        // idle | downloading | ready | failed
  const [progress, setProgress] = useState(0);
  const [failCode, setFailCode] = useState('');
  const [collapsed, setCollapsed] = useState(false);
  const [hidden, setHidden] = useState(false);       // mijoz oynani tortib/✕ bilan yopdi — ilovaga qayta kirguncha yashirin (snooze EMAS)
  const [tapping, setTapping] = useState(false);      // tugma bosildi — do'kon ochilguncha ikki marta bosilmasin, mijoz javobni ko'rsin
  const lastSoft = useRef(0);
  const busy = useRef(false);
  const working = useRef(false);                     // bir vaqtda bitta yangilanish jarayoni
  const shown = useRef('');
  const availSeen = useRef('');
  const cfgRef = useRef(null);
  const storeRef = useRef({});
  const langRef = useRef(lang);
  const onlineHook = useRef(false);
  const workingPhaseRef = useRef(false);
  const pathRef = useRef(location.pathname);
  useEffect(() => { langRef.current = lang; }, [lang]);
  useEffect(() => { pathRef.current = location.pathname; }, [location.pathname]);

  const ev = useCallback((event, extra = {}) => {
    const c = clientInfo();
    tracker.track(event, { platform: c.channel, currentVersion: c.appVersion, ...extra });
  }, []);

  const check = useCallback(async ({ soft = true, refetch = false, ignoreSnooze = false } = {}) => {
    if (!isNativeApp() || busy.current) return;
    busy.current = true;
    try {
      await clientReady;
      const c = clientInfo();
      const { channel: platform, appVersion: current } = c;

      // Oldingi yangilanish bajarilganmi (TZ: "ilova qayta ochilganda versiya qayta tekshiriladi")
      const pend = checkPending(current);
      if (pend?.status === 'verified') {
        ev('app_update_verified', { targetVersion: pend.pending.target, updateType: pend.pending.type });
        clearPending(); clearPolicyCache(); setView(null); setPhase('idle');
      } else if (pend?.status === 'stale') clearPending();
      const justUpdated = noteInstalledVersion(current);

      ev('app_version_check_started');
      const [live, info] = await Promise.all([
        soft ? checkLiveUpdate().catch(() => 'error') : Promise.resolve('skip'),
        // Telefonning o'zi do'kondan tekshiradi (Android — Google Play, iOS — App Store): server bilmasa ham oyna chiqadi.
        // Plagin javob bermasa kutib qolmaydi.
        Promise.race([storeInfo().catch(() => null), new Promise((r) => setTimeout(() => r(null), 4000))]),
      ]);
      storeRef.current = info?.store || {};

      // Siyosat: kesh (6 soat) → server → eski tizim zaxirasi
      const cached = readPolicyCache(current);
      let policy = cached?.fresh && !refetch ? cached.policy : null;
      if (!policy) {
        try {
          const raw = await api.getVersionPolicy(langRef.current, {
            headers: {
              'X-Platform': platform, 'X-App-Version': current || '', 'X-Build-Number': c.appBuild || '', 'X-App-Channel': 'production',
            },
          });
          policy = normalizePolicy(raw);
          if (policy) writePolicyCache(policy, current);
        } catch (e) {
          if (e?.status === 404 || e?.status === 400) {
            // Eski server — oldingi tizim
            const cfg = await api.getAppConfig().catch(() => cfgRef.current);
            cfgRef.current = cfg || cfgRef.current;
            const legacy = decide({ platform, current: info?.current || current, store: info?.store || {}, cfg: cfgRef.current || {}, snooze: null });
            policy = policyFromLegacy(platform, legacy);
          } else {
            policy = cached?.policy || null;       // tarmoq yo'q: oxirgi ma'lum qaror
            if (!policy && !onlineHook.current) {  // keshsiz — BLOKLANMAYDI, internet qaytganda qayta tekshiriladi
              onlineHook.current = true;
              window.addEventListener('online', () => { onlineHook.current = false; check({ soft: false, refetch: true }); }, { once: true });
            }
          }
        }
      }
      // Server bilmagan, lekin do'kon "yangisi bor" degan holat (2026-12)
      policy = mergeStorePolicy({ policy, store: info?.store, current, platform });
      // Mijoz hozirgina yangilagan, lekin do'kon/e'lon hali bundan ham yangi versiya deydi (do'kon kechikishi) — 7 kun bezovta qilmaymiz.
      // Majburiy (minimal versiyadan eski) holatga tegilmaydi.
      if (justUpdated && policy?.latestVersion && !policy.forceUpdate) writeSnooze(snoozeKeyOf(policy), 7);
      ev('app_version_check_completed', { targetVersion: policy?.latestVersion || '', updateType: policy?.updateType || '' });

      const res = decidePolicy({ policy, snooze: ignoreSnooze ? null : readSnooze(), current });
      if (res.kind === 'none') { if (soft) lastSoft.current = Date.now(); return; }
      const fingerprint = `${res.kind}:${res.policy.latestVersion}`;
      if (availSeen.current !== fingerprint) { availSeen.current = fingerprint; ev('app_update_available', { targetVersion: res.policy.latestVersion, updateType: res.kind }); }

      if (res.kind === 'mandatory') { setHidden(false); setView(res); return; }
      if (!soft) return;
      lastSoft.current = Date.now();
      /*
       * 2026-12: jim veb-yangilanish (OTA, `live`) tayyor bo'lsa ham oyna chiqadi. Oldin bu yerda to'xtardi — OTA faqat
       * veb-qismni yangilaydi, do'kondagi native versiyani EMAS; deploy kuniga bir necha marta bo'lgani uchun oyna
       * deyarli hech qachon chiqmasdi. `live` faqat analitika uchun.
       */
      void live;
      setHidden(false);
      setView(res);
    } catch { /* jim */ } finally {
      busy.current = false;
    }
  }, [ev]);

  useEffect(() => {
    if (!isNativeApp()) return undefined;
    // "Yangi versiya chiqdi" bildirishnomasi bosilib ilova ochilgan bo'lsa — kesh va "Keyinroq"siz, darhol
    const fromPush = consumeUpdatePush();
    const tm = setTimeout(() => check(fromPush ? { soft: true, refetch: true, ignoreSnooze: true } : { soft: true }), FIRST_CHECK_MS);
    // Ilova ochiq turganda bildirishnoma bosilsa
    const onPush = () => { consumeUpdatePush(); check({ soft: true, refetch: true, ignoreSnooze: true }); };
    window.addEventListener(UPDATE_PUSH_EVENT, onPush);
    return () => { clearTimeout(tm); window.removeEventListener(UPDATE_PUSH_EVENT, onPush); };
  }, [check]);

  useEffect(() => {
    if (!isNativeApp()) return undefined;
    const handles = [];
    let pausedAt = 0;
    import('@capacitor/app').then(async ({ App }) => {
      handles.push(await App.addListener('pause', () => { pausedAt = Date.now(); }));
      handles.push(await App.addListener('resume', async () => {
        const away = pausedAt ? Date.now() - pausedAt : 0;
        pausedAt = 0;
        setHidden(false);                     // yopib qo'ygan bo'lsa — ilovaga qaytganda yana chiqadi
        if (!workingPhaseRef.current) working.current = false;   // Play oynasi javobsiz qolgan bo'lsa tugma qotib qolmasin
        // Yangilanish qo'llansa ilova qayta yuklanadi — mijoz o'sha sahifa va joyga splash'siz qaytsin (lib/resumeState.js)
        touchResume();
        if (await applyIfIdle({ backgroundMs: away, onHome: pathRef.current === '/' })) return; // qayta yuklanmoqda
        check({ soft: Date.now() - lastSoft.current > SOFT_EVERY_MS });
      }));
    }).catch(() => {});
    return () => { handles.forEach((h) => h?.remove?.()); };
  }, [check]);

  useEffect(() => { workingPhaseRef.current = phase === 'downloading'; }, [phase]);

  const kind = view?.kind;
  const policy = view?.policy;
  const mandatory = kind === 'mandatory';
  const isIos = clientInfo().channel === 'ios';
  const onHome = isCalmPath(location.pathname);   // ixtiyoriy oyna — faqat "tinch" sahifalarda
  const modalVisible = Boolean(view) && !hidden && (mandatory || onHome || phase === 'downloading' || phase === 'ready' || phase === 'failed') && !(collapsed && phase === 'downloading');

  // "Oyna ko'rsatildi" — har bir holat uchun bir marta
  useEffect(() => {
    if (!modalVisible || !policy) return;
    const key = `${kind}:${policy.latestVersion}:${phase}`;
    if (shown.current === key) return;
    shown.current = key;
    if (phase === 'idle') ev('app_update_prompt_shown', { targetVersion: policy.latestVersion, updateType: kind });
  }, [modalVisible, kind, policy, phase, ev]);

  const target = policy?.latestVersion || '';
  const fail = useCallback((e) => {
    const code = errorCodeOf(e);
    working.current = false;
    setFailCode(code); setPhase('failed'); setCollapsed(false);
    ev('app_update_failed', { targetVersion: target, updateType: kind, errorCode: code });
  }, [ev, target, kind]);

  const goStore = useCallback(async () => {
    ev('app_update_store_opened', { targetVersion: target, updateType: kind });
    markPending({ from: clientInfo().appVersion, target: target || '999999.0.0', type: kind });
    await openStore(policy?.storeUrl);
  }, [ev, policy, target, kind]);

  const later = useCallback(() => {
    ev('app_update_declined', { targetVersion: target, updateType: kind });
    writeSnooze(snoozeKeyOf(policy), snoozeDaysFor(kind, policy));
    setView(null); setPhase('idle'); setCollapsed(false); setHidden(false);
  }, [ev, target, kind, policy]);

  const dismiss = useCallback(() => setHidden(true), []);

  const accept = useCallback(async () => {
    if (working.current || !policy) return;
    setTapping(true); setTimeout(() => setTapping(false), 2500);
    ev('app_update_accepted', { targetVersion: target, updateType: kind });
    if (isIos) { // iPhone: App Store — Apple ruxsat bermaydi, qaytganda versiya tekshiriladi
      await goStore();
      if (!mandatory) { writeSnooze(snoozeKeyOf(policy), snoozeDaysFor(kind, policy)); setView(null); }
      return;
    }
    const st = storeRef.current || {};
    working.current = true;
    try {
      markPending({ from: clientInfo().appVersion, target: target || '999999.0.0', type: kind });
      if (mandatory && st.immediateAllowed) { // Android kritik: Google Play'ning o'z oynasi
        ev('app_update_download_started', { targetVersion: target, updateType: kind });
        await immediateUpdate();
        working.current = false;
        return;
      }
      if (st.flexibleAllowed) {
        setProgress(0); setFailCode(''); setPhase('downloading'); setCollapsed(false);
        ev('app_update_download_started', { targetVersion: target, updateType: kind });
        await flexibleUpdate(
          () => { working.current = false; setPhase('ready'); setCollapsed(false); ev('app_update_download_completed', { targetVersion: target, updateType: kind }); },
          { onProgress: setProgress, onFail: fail },
        );
        return;
      }
      working.current = false; // Play fonda ruxsat bermadi / hali tarqatilmagan — do'kon sahifasi
      await goStore();
    } catch (e) {
      fail(e);
    }
  }, [policy, target, kind, mandatory, isIos, ev, goStore, fail]);

  const restart = useCallback(async () => {
    ev('app_update_installed', { targetVersion: target, updateType: kind });
    tracker.flush();
    try { await completeFlexible(); } catch (e) { fail(e); }
  }, [ev, target, kind, fail]);

  if (!view || !policy) return null;

  return (
    <UpdateCard
      kind={kind} phase={phase} progress={progress} failCode={failCode} policy={policy} isIos={isIos}
      flexible={Boolean(storeRef.current?.flexibleAllowed)} immediate={Boolean(storeRef.current?.immediateAllowed)}
      modalVisible={modalVisible} collapsed={collapsed} t={t}
      onAccept={accept} onLater={later} onRestart={restart} onStore={goStore}
      onCollapse={() => setCollapsed(true)} onDismiss={dismiss} tapping={tapping} onRetry={() => { setPhase('idle'); accept(); }}
    />
  );
}
