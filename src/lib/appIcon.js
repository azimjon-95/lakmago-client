/**
 * Mavsumiy ilova ikonkasini QŎLLAŞ (faqat iOS/Android ilovada; veb/Telegram'da heç narsa qilmaydi).
 * Qaysi mavzu kerakligini lib/appIconSchedule.js aytadi; native plagin (AppIcon) ikonkani almaştiradi:
 *   iOS     — alternate app icon (tizim "ikonka ŏzgartirildi" oynasini kŏrsatadi — Apple çeklovi, jimgina bŏlmaydi);
 *   Android — activity-alias almaştiriladi (ba'zi launcher'larda yañilaniş bir neça soniya oladi).
 * Faqat mavzu HAQIQATAN ŏzgarganda çaqiriladi; xato ilovani heç qaçon buzmaydi. Batafsil: APP-ICONS.md
 */
import { Capacitor, registerPlugin } from '@capacitor/core';
import { App } from '@capacitor/app';
import { iconThemeForDate } from './appIconSchedule.js';

const AppIcon = registerPlugin('AppIcon');

let busy = false;
let failedTheme = null;   // şu işga tuşirişda qŏllab bŏlmagan mavzu — qayta-qayta urinmaymiz (keyingi oçilişda yana urinadi)

export async function syncAppIcon(now = new Date()) {
  if (busy) return { skipped: 'busy' };
  let native = false;
  try { native = Capacitor.isNativePlatform(); } catch { /* veb */ }
  if (!native) return { skipped: 'web' };

  busy = true;
  try {
    const want = iconThemeForDate(now);
    if (want === failedTheme) return { skipped: 'failed-before', theme: want };
    const { theme: current } = await AppIcon.getCurrent();
    if (current === want) return { theme: want, changed: false };
    await AppIcon.setIcon({ theme: want });
    return { theme: want, changed: true };
  } catch (e) {
    failedTheme = iconThemeForDate(now);
    return { error: e?.message || String(e) };
  } finally {
    busy = false;
  }
}

/** Ilova oçilgandan bir ozdan keyin va har safar oldiñi plaña qaytganda (kun/fasl ŏzgargan bŏlişi mumkin) tekshiradi. */
export function startAppIconSync({ delayMs = 4000 } = {}) {
  let native = false;
  try { native = Capacitor.isNativePlatform(); } catch { /* veb */ }
  if (!native) return;
  setTimeout(() => { syncAppIcon(); }, delayMs);                  // birinçi ekran va guest-first oqimiga xalaqit bermaslik uçun keçiktirilgan
  try {
    App.addListener('appStateChange', ({ isActive }) => { if (isActive) syncAppIcon(); });
  } catch { /* plagin yŏq — faqat işga tuşganda tekşiramiz */ }
}
