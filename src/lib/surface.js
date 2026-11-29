/*
 * «Qaysi yuzada ochildi»: ilova (veb-app) yoki oddiy brauzerdagi landing.
 *
 *  • native   — iOS/Android ilova (Capacitor)            → ilova
 *  • telegram — Telegram Mini App                         → ilova
 *  • web      — oddiy brauzer (Safari, Chrome, ...)       → landing (kompaniya haqida)
 *
 * Brauzerda ham ilovani ochish uchun: ?app=1 (sessionStorage'da eslab qolinadi).
 * Bu qaror faqat KO'RINISH uchun — buyurtma/auth logikasi o'zgarmaydi.
 */
import { isNativeApp } from './clientInfo';
import { isTelegramEnv } from './telegram';

const KEY = 'lgo_app_surface';

export function isAppSurface() {
  if (isNativeApp() || isTelegramEnv()) return true;
  try {
    if (new URLSearchParams(window.location.search).get('app') === '1') {
      window.sessionStorage.setItem(KEY, '1');
    }
    return window.sessionStorage.getItem(KEY) === '1';
  } catch {
    return false; // storage yo'q bo'lsa — landing (xavfsiz standart)
  }
}

/** Landing ko'rsatiladigan yo'llar: faqat maxfiylik siyosati ilova ichida ham ochiq qoladi (do'kon talabi) */
export function shouldShowLanding(pathname = window.location.pathname) {
  if (isAppSurface()) return false;
  return !pathname.startsWith('/privacy');
}
