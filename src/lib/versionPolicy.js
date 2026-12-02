import { compareVersions } from './appUpdate';

/*
 * ═══════════════════════════════════════════════════════════
 * MARKAZIY VERSIYA NAZORATI — mijoz tomoni (faqat native iOS / Android)
 * ═══════════════════════════════════════════════════════════
 * Server: GET /api/v1/app/version  → { success, data: { forceUpdate, updateAvailable, updateType, latestVersion,
 *   minimumVersion, storeUrl, releaseNotes[], ... } }. Qaror serverda (minimal versiya, rollout, tekshiruv yoqilganligi);
 * mijoz faqat uni ko'rsatadi + eslatma oralig'i ("Keyinroq") + kesh + analitika.
 *
 * Qoidalar (TZ 2026-12):
 *   • javob VALIDATSIYA qilinadi, do'kon havolasi whitelist'dan o'tadi (boshqa domen — bo'sh);
 *   • majburiy yangilanish keshlanadi: internet o'chirib "aylanib o'tib" bo'lmaydi, lekin keshi bo'lmasa va tarmoq yo'q bo'lsa — BLOKLANMAYDI;
 *   • bir sessiyada ortiqcha so'rov yo'q (kesh 6 soat), internet qaytganda qayta tekshiriladi;
 *   • yangilanish natijasi: pending yozuvi → ilova yangi versiyada qayta ochilganda app_update_verified.
 * Eski server (404) bo'lsa — lib/appUpdate.js decide() + /app/config zaxirasi (AppUpdate.jsx).
 */
export const POLICY_KEY = 'lokma_vpolicy_v1';
export const PENDING_KEY = 'lokma_update_pending_v1';
export const POLICY_TTL_MS = 6 * 60 * 60_000;
export const SNOOZE_DAYS = { optional: 3, recommended: 1 };
export const STORE_URL_RE = /^https:\/\/(?:apps\.apple\.com|itunes\.apple\.com|play\.google\.com)\//i;
const TYPES = ['optional', 'recommended', 'mandatory'];

const str = (v, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Server javobini tekshirib, xavfsiz shaklga keltiradi. Yaroqsiz → null (ilova HECH QACHON shu sabab bloklanmaydi). */
export function normalizePolicy(raw) {
  const d = raw && typeof raw === 'object' ? (raw.data && typeof raw.data === 'object' ? raw.data : raw) : null;
  if (!d || typeof d !== 'object') return null;
  if (d.platform !== 'ios' && d.platform !== 'android') return null;
  const storeUrl = STORE_URL_RE.test(str(d.storeUrl, 500)) ? str(d.storeUrl, 500) : '';
  const notes = Array.isArray(d.releaseNotes) ? d.releaseNotes.map((x) => str(x, 120)).filter(Boolean).slice(0, 6) : [];
  return {
    platform: d.platform,
    latestVersion: str(d.latestVersion, 40),
    latestBuild: Number.isFinite(Number(d.latestBuild)) ? Math.max(0, Math.trunc(Number(d.latestBuild))) : 0,
    minimumVersion: str(d.minimumVersion, 40),
    storeUrl,
    updateType: TYPES.includes(d.updateType) ? d.updateType : 'optional',
    releaseNotes: notes,
    forceUpdate: d.forceUpdate === true,
    updateAvailable: d.updateAvailable === true || d.forceUpdate === true,
    checkEnabled: d.checkEnabled !== false,
  };
}

/** Eski tizim (decide + /app/config) natijasini yangi shaklga keltiradi (eski server yoki 404). */
export function policyFromLegacy(platform, res) {
  if (!res || res.action === 'none' || res.action === 'flexible') return null;
  const force = res.action === 'force';
  return {
    platform, latestVersion: res.version || '', latestBuild: 0, minimumVersion: '', storeUrl: STORE_URL_RE.test(res.storeUrl || '') ? res.storeUrl : '',
    updateType: force ? 'mandatory' : 'optional', releaseNotes: [], forceUpdate: force, updateAvailable: true, checkEnabled: true,
  };
}

/**
 * Sof qaror. Natija: { kind: 'none' | 'optional' | 'recommended' | 'mandatory', policy }.
 *   mandatory — hamma sahifada, yopib bo'lmaydi;
 *   optional / recommended — faqat bosh sahifada (savat/to'lov paytida bezovta qilinmaydi), "Keyinroq" bosilsa N kun jim.
 */
export function decidePolicy({ policy, snooze = null, now = Date.now(), current = '' }) {
  if (!policy || policy.checkEnabled === false) return { kind: 'none' };
  // Lokal himoya: keshdagi siyosat bo'yicha ilova allaqachon yangi bo'lsa — hech narsa
  if (current && policy.latestVersion && compareVersions(current, policy.latestVersion) >= 0 && !policy.forceUpdate) return { kind: 'none' };
  if (current && policy.forceUpdate && policy.minimumVersion && compareVersions(current, policy.minimumVersion) >= 0) return { kind: 'none' };
  if (policy.forceUpdate) return { kind: 'mandatory', policy };
  if (!policy.updateAvailable) return { kind: 'none' };
  const kind = policy.updateType === 'recommended' ? 'recommended' : 'optional';
  if (snooze && snooze.version === (policy.latestVersion || 'new') && now < snooze.until) return { kind: 'none' };
  return { kind, policy };
}

export const snoozeDaysFor = (kind) => SNOOZE_DAYS[kind] || SNOOZE_DAYS.optional;

/* ───────── kesh va "yangilanish kutilmoqda" yozuvi ───────── */
const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* */ } };
const drop = (k) => { try { localStorage.removeItem(k); } catch { /* */ } };

/** Kesh faqat SHU o'rnatilgan versiya uchun yaroqli (ilova yangilangach eski qaror qolmasin). */
export function readPolicyCache(current, now = Date.now()) {
  const c = read(POLICY_KEY);
  if (!c || c.current !== current || !c.policy) return null;
  const policy = normalizePolicy(c.policy);
  if (!policy) return null;
  return { policy, fresh: now - (c.at || 0) < POLICY_TTL_MS };
}
export function writePolicyCache(policy, current, now = Date.now()) { write(POLICY_KEY, { at: now, current, policy }); }
export function clearPolicyCache() { drop(POLICY_KEY); }

export function markPending({ from, target, type }, now = Date.now()) { write(PENDING_KEY, { from, target, type, at: now }); }
export const readPending = () => read(PENDING_KEY);
export const clearPending = () => drop(PENDING_KEY);

/**
 * Ilova qayta ochilganda: kutilgan yangilanish bajarilganmi.
 * 'verified' — ilova target yoki undan yangi versiyada; 'stale' — 30 kundan oshdi (tashlandi); null — hali emas / yo'q.
 */
export function checkPending(current, now = Date.now()) {
  const p = read(PENDING_KEY);
  if (!p || !p.target) return null;
  if (current && compareVersions(current, p.target) >= 0) return { status: 'verified', pending: p };
  if (now - (p.at || 0) > 30 * 86_400_000) return { status: 'stale', pending: p };
  return null;
}

/** Native plagin xatosidan qisqa kod (analitika va mijoz xabari uchun) */
export function errorCodeOf(e) {
  const raw = String(e?.code || e?.errorCode || e?.message || e || '').toUpperCase();
  if (/CANCEL|USER_DENIED|RESULT_CANCELED/.test(raw)) return 'CANCELLED';
  if (/NETWORK|OFFLINE|TIMEOUT|FETCH/.test(raw)) return 'NETWORK';
  if (/STORAGE|SPACE|INSUFFICIENT/.test(raw)) return 'NO_SPACE';
  if (/NOT_AVAILABLE|NO_UPDATE|NOT_ALLOWED|NOT_FOUND|UNAVAILABLE/.test(raw)) return 'NOT_AVAILABLE';
  if (/PLAY|STORE|SERVICE/.test(raw)) return 'STORE';
  return raw ? raw.replace(/[^A-Z0-9_]/g, '_').slice(0, 40) || 'UNKNOWN' : 'UNKNOWN';
}

/* ───────── analitika (12 ta voqea) — ilovani HECH QACHON to'xtatmaydi ───────── */
export const UPDATE_EVENTS = [
  'app_version_check_started', 'app_version_check_completed', 'app_update_available', 'app_update_prompt_shown',
  'app_update_accepted', 'app_update_declined', 'app_update_download_started', 'app_update_download_completed',
  'app_update_installed', 'app_update_failed', 'app_update_store_opened', 'app_update_verified',
];

/** Voqealarni yig'ib, bitta so'rovda yuboradi (delayMs ichida to'planganlar birga; ≤20 ta). Xato — jim. */
export function createEventTracker(send, { delayMs = 1500, max = 20, setT = setTimeout } = {}) {
  let queue = []; let timer = null;
  const flush = () => {
    timer = null;
    const batch = queue.splice(0, max);
    if (queue.length) timer = setT(flush, delayMs);
    if (!batch.length) return Promise.resolve();
    try { return Promise.resolve(send(batch)).catch(() => {}); } catch { return Promise.resolve(); }
  };
  return {
    track(event, f = {}) {
      if (!UPDATE_EVENTS.includes(event)) return false;
      queue.push({
        event, platform: f.platform || '', currentVersion: str(f.currentVersion, 40), targetVersion: str(f.targetVersion, 40),
        updateType: f.updateType || '', errorCode: str(f.errorCode, 40),
      });
      if (!timer) timer = setT(flush, delayMs);
      return true;
    },
    flush,
    get size() { return queue.length; },
  };
}
