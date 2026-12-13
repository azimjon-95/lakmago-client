/**
 * Mavsumiy ilova ikonkasini QO'LLASH (faqat iOS/Android ilovada; veb/Telegram'da hech narsa qilmaydi).
 * Qaysi mavzu kerakligini SERVER aytadi (admin panel → "Ilova ikonkasi"; lib/appIconPolicy.js), zaxira — kesh va
 * o'rnatilgan taqvim (lib/appIconSchedule.js). Native plagin (AppIcon) ikonkani almashtiradi:
 *   iOS     — alternate app icon (tizim "ikonka o'zgartirildi" oynasini ko'rsatadi — Apple cheklovi, jimgina bo'lmaydi);
 *   Android — activity-alias almashtiriladi (ba'zi launcher'larda yangilanish bir necha soniya oladi).
 * Faqat mavzu HAQIQATAN o'zgarganda chaqiriladi; xato ilovani hech qachon buzmaydi. Batafsil: APP-ICONS.md
 */
import { Capacitor, registerPlugin } from '@capacitor/core';
import { App } from '@capacitor/app';
import { api } from '../api';
import {
  normalizeIconResponse, pickIconTheme, readIconCache, shouldFetch, supportedParam, writeIconCache,
} from './appIconPolicy.js';

const AppIcon = registerPlugin('AppIcon');

let busy = false;
let pendingTheme = null;  // Android: almashtirish ilova FONGA ketganda (quyida)

/*
 * Android: launcher yorlig'i (activity-alias) ilova OCHIQ turganda almashtirilsa, ba'zi telefon/launcher'larda
 * vazifa (task) yopilib ilova qayta ishga tushadi — mijoz uchun "o'zi qayta yuklandi". Shuning uchun Android'da
 * kerakli mavzu faqat aniqlanadi, almashtirish esa ilova fonga ketganda (appStateChange isActive=false) bajariladi.
 * iOS: tizim baribir oyna ko'rsatadi va ilovani qayta yuklamaydi — o'zgarishsiz.
 */
const deferToBackground = () => { try { return Capacitor.getPlatform() === 'android'; } catch { return false; } };

async function applyPendingIcon() {
  const theme = pendingTheme;
  if (!theme) return;
  pendingTheme = null;
  try { await AppIcon.setIcon({ theme }); } catch { failedTheme = theme; }
}
let failedTheme = null;   // shu ishga tushirishda qo'llab bo'lmagan mavzu — qayta-qayta urinmaymiz (keyingi ochilishda yana urinadi)

/** Server (yoki kesh / taqvim) bo'yicha bugungi mavzu. Tarmoq xatosi ilovaga ta'sir qilmaydi. */
async function wantedTheme({ force, now }) {
  const cache = readIconCache();
  let remote = null;
  if (shouldFetch(cache, { force, now: now.getTime() })) {
    try {
      remote = normalizeIconResponse(await api.getAppIcon(supportedParam()));
      if (remote) writeIconCache(remote, now.getTime());
    } catch { /* oflayn / eski server (404) — kesh yoki taqvim */ }
  } else {
    return { theme: cache.theme, source: 'cache' };
  }
  return pickIconTheme({ remote, cache, now: now.getTime(), date: now });
}

export async function syncAppIcon({ force = false, now = new Date() } = {}) {
  if (busy) return { skipped: 'busy' };
  let native = false;
  try { native = Capacitor.isNativePlatform(); } catch { /* veb */ }
  if (!native) return { skipped: 'web' };

  busy = true;
  let want = null;
  try {
    ({ theme: want } = await wantedTheme({ force, now }));
    if (want === failedTheme) return { skipped: 'failed-before', theme: want };
    const { theme: current } = await AppIcon.getCurrent();
    if (current === want) { pendingTheme = null; return { theme: want, changed: false }; }
    if (deferToBackground()) { pendingTheme = want; return { theme: want, changed: false, deferred: true }; }
    await AppIcon.setIcon({ theme: want });
    return { theme: want, changed: true };
  } catch (e) {
    failedTheme = want;
    return { error: e?.message || String(e) };
  } finally {
    busy = false;
  }
}

/** Ilova ochilgandan bir ozdan keyin va har safar oldingi planga qaytganda (kun/fasl o'zgargan bo'lishi mumkin) tekshiradi. */
export function startAppIconSync({ delayMs = 4000 } = {}) {
  let native = false;
  try { native = Capacitor.isNativePlatform(); } catch { /* veb */ }
  if (!native) return;
  setTimeout(() => { syncAppIcon({ force: true }); }, delayMs);                  // birinchi ekran va guest-first oqimiga xalaqit bermaslik uchun kechiktirilgan
  try {
    App.addListener('appStateChange', ({ isActive }) => {
      if (isActive) syncAppIcon();
      else applyPendingIcon();       // Android: mijoz ko'rmayotgan paytda
    });
  } catch { /* plagin yo'q — faqat ishga tushganda tekshiramiz */ }
}
