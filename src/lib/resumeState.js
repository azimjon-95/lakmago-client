import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { isNativeApp } from './clientInfo.js';

/*
 * ═══════════════════════════════════════════════════════════
 * ILOVAGA QAYTISH — "hech narsa bo'lmagandek" (faqat iOS / Android ilova)
 * ═══════════════════════════════════════════════════════════
 *
 * Muammo: mijoz ilovadan chiqib (boshqa ilova, qo'ng'iroq, Click to'lovi) qaytsa, OS ilovani
 * fonda yopib qo'ygan bo'lishi mumkin (arzon Android'larda va iOS'da xotira kam bo'lganda —
 * odatiy hol), yoki jim yangilanish (lib/liveUpdate.js) uni qayta yuklaydi. Ilgari bunda:
 * brend splash, bosh sahifa, bo'sh skeletonlar — mijoz qayerda bo'lgani yo'qolardi.
 *
 * Endi: ilova fonga ketayotganda (va har sahifa almashganda) joriy sahifa va scroll joyi
 * qurilmada eslanadi. RESUME_WINDOW_MS ichida qayta ochilsa:
 *   • splash ko'rsatilmaydi (index.html boot-kadri ham) — darhol ilova
 *   • o'sha sahifa ochiladi (orqaga tugmasi lib/backRoute.js bo'yicha to'g'ri ishlaydi)
 *   • o'sha scroll joyiga qaytadi (lib/scrollMemory.js)
 * Uzoqroq vaqtdan keyin yoki havola/push bilan ochilsa — odatdagidek (splash, bosh sahifa).
 *
 * Telegram / brauzerda ishlamaydi: brauzer URL'ni o'zi saqlaydi, Telegram'da mijoz ilovani
 * ataylab yopadi. Hech narsa so'ralmaydi (guest-first). Shaxsiy ma'lumot saqlanmaydi — faqat yo'l.
 */

export const RESUME_KEY = 'lokma_resume_v1';
export const RESUME_WINDOW_MS = 30 * 60_000;
export const SPLASH_KEY = 'lokmago_splash_seen';   // App.jsx / index.html bilan bir xil

// Qaytarib ochsa bo'ladigan sahifalar (maxfiylik siyosati va noma'lum yo'llar — yo'q)
const RESTORABLE = [
  /^\/$/,
  /^\/restaurant\/[\w-]{1,64}(\/reserve)?$/,
  /^\/food\/[\w-]{1,64}$/,
  /^\/market(\/products)?$/,
  /^\/weddings(\/venue\/[\w-]{1,80})?$/,
  /^\/(search|favorites|orders|profile|cart|my-reservations|help)$/,
  /^\/discover\/[\w-]{1,40}$/,
  /^\/order\/track(\/[\w-]{1,64})?$/,
];

export function isRestorable(path) {
  const [pathname] = String(path || '').split('?');
  return RESTORABLE.some((re) => re.test(pathname));
}

const read = () => { try { return JSON.parse(localStorage.getItem(RESUME_KEY) || 'null'); } catch { return null; } };
const write = (v) => { try { localStorage.setItem(RESUME_KEY, JSON.stringify(v)); } catch { /* to'la / bloklangan */ } };

/** Sof qaror (test qilinadi). @returns null | { path, y } */
export function decideResume({ saved, now, native, pathname, hasDeepLink }) {
  if (!native || hasDeepLink) return null;
  if (pathname !== '/') return null;                         // ilova boshqa joydan ochilgan — tegmaymiz
  if (!saved || typeof saved.path !== 'string' || !Number.isFinite(saved.at)) return null;
  const age = now - saved.at;
  if (age < 0 || age > RESUME_WINDOW_MS) return null;
  if (!isRestorable(saved.path)) return null;
  const y = Number.isFinite(saved.y) && saved.y > 0 ? Math.round(saved.y) : 0;
  return { path: saved.path, y };
}

let pendingScroll = null;   // { path, y } — birinchi render'da ScrollMemory oladi

/** scrollMemory.js — tiklangan sahifaning joyi (bir marta). */
export function takeResumeScroll(path) {
  const p = pendingScroll;
  pendingScroll = null;
  return p && p.path === path ? p.y : 0;
}

/**
 * main.jsx — render'dan OLDIN (restoreLastHome'dan oldin). true → ilova "issiq" qaytdi.
 * @param {{hasDeepLink?: boolean}} opts
 */
export function restoreResume({ hasDeepLink = false } = {}) {
  try {
    const r = decideResume({
      saved: read(), now: Date.now(), native: isNativeApp(), pathname: window.location.pathname, hasDeepLink,
    });
    if (!r) return false;
    if (r.path !== window.location.pathname + window.location.search) {
      window.history.replaceState(window.history.state, '', r.path);
    }
    pendingScroll = { path: r.path, y: r.y };
    // Splash va boot-kadr — kerak emas (index.html'dagi skript ham shu qoidani tekshiradi)
    try { sessionStorage.setItem(SPLASH_KEY, '1'); } catch { /* */ }
    try { window.__splash?.stop(); document.getElementById('boot')?.remove(); document.documentElement.classList.remove('boot-on'); } catch { /* */ }
    return true;
  } catch {
    return false;   // yordamchi: xato bo'lsa ilova odatdagidek ochiladi
  }
}

let currentPath = '';
function snapshot() {
  if (!currentPath) return;
  write({ path: currentPath, y: Math.round(window.scrollY || 0), at: Date.now() });
}

/** Hozirgi sahifani "hozir" vaqti bilan eslash — ilova shu zahoti qayta yuklansa (jim yangilanish), mijoz shu yerga qaytadi. */
export function touchResume() {
  if (!isNativeApp()) return;
  snapshot();
}

let started = false;
/** Fonga ketish paytini tutish (bir marta). */
function startTracking() {
  if (started || typeof window === 'undefined') return;
  started = true;
  document.addEventListener('visibilitychange', () => { if (document.hidden) snapshot(); });
  window.addEventListener('pagehide', snapshot);
  import('@capacitor/app')
    .then(({ App }) => App.addListener('pause', snapshot))
    .catch(() => { /* plagin yo'q — visibilitychange yetadi */ });
}

/** Router ichida (App.jsx): sahifa almashganda yo'lni eslaydi. */
export function ResumeMemory() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    if (!isNativeApp()) return;
    startTracking();
    currentPath = pathname + search;
    snapshot();
  }, [pathname, search]);
  return null;
}
