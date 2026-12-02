/**
 * Ilova ikonkasi — SERVER qarori (admin panel: "Ilova ikonkasi") + zaxiralar. Toza mantiq (Capacitor/DOM kerak emas), testlanadi.
 *
 * Manba tartibi:
 *   1. Server GET /api/v1/app/icon?supported=… — admin fasllari / qo'lda tanlov / o'chiq rejim (server faqat shu ilovada BOR ikonkani beradi)
 *   2. Oxirgi server javobi (kesh, 24 soatgacha) — internet yo'q bo'lsa
 *   3. O'rnatilgan taqvim (lib/appIconSchedule.js) — eski server (404), kesh yo'q yoki eskirgan
 * Ilova ochilganda server har safar so'raladi; oldingi planga qaytganda — 10 daqiqada bir (admin "Yuborish" bosgach tez yetib boradi).
 */
import { ICON_THEMES, iconThemeForDate } from './appIconSchedule.js';

export const ICON_CACHE_KEY = 'lokma_icon_policy_v1';
export const REFETCH_MS = 10 * 60_000;
export const CACHE_MAX_AGE_MS = 24 * 60 * 60_000;

/** Server javobini tekshiradi: faqat ilova biladigan mavzu. Yaroqsiz → null */
export function normalizeIconResponse(raw) {
  const d = raw && typeof raw === 'object' ? (raw.data && typeof raw.data === 'object' ? raw.data : raw) : null;
  if (!d || typeof d.theme !== 'string' || !ICON_THEMES.includes(d.theme)) return null;
  const version = Number.isFinite(Number(d.version)) ? Number(d.version) : 0;
  return { theme: d.theme, version, reason: typeof d.reason === 'string' ? d.reason.slice(0, 40) : '' };
}

export function readIconCache(storage = globalThis.localStorage) {
  try {
    const c = JSON.parse(storage?.getItem(ICON_CACHE_KEY) || 'null');
    return c && ICON_THEMES.includes(c.theme) && Number.isFinite(c.at) ? c : null;
  } catch { return null; }
}
export function writeIconCache(v, now = Date.now(), storage = globalThis.localStorage) {
  try { storage?.setItem(ICON_CACHE_KEY, JSON.stringify({ theme: v.theme, version: v.version || 0, at: now })); } catch { /* */ }
}

/** Serverdan qayta so'rash kerakmi: majburiy (ilova ochilishi) yoki kesh REFETCH_MS dan eski */
export const shouldFetch = (cache, { force = false, now = Date.now() } = {}) => force || !cache || now - cache.at >= REFETCH_MS;

/**
 * Yakuniy mavzu.
 * @param remote  normalizeIconResponse natijasi (yoki null — so'ralmadi / xato)
 * @param cache   readIconCache natijasi
 */
export function pickIconTheme({ remote = null, cache = null, now = Date.now(), date = new Date(now) } = {}) {
  if (remote) return { theme: remote.theme, source: 'server' };
  if (cache && now - cache.at < CACHE_MAX_AGE_MS) return { theme: cache.theme, source: 'cache' };
  return { theme: iconThemeForDate(date), source: 'calendar' };
}

export const supportedParam = () => ICON_THEMES.join(',');
