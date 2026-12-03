/**
 * Tizim status bar (soat, antenna, Wi-Fi, batareya) ikonkalari rangini sahifa fon rasmiga moslash.
 * Faqat iOS/Android ilovada ishlaydi; veb va Telegram'da hech narsa qilmaydi.
 *
 * Capacitor 8 YADROSIDAGI `SystemBars` plagini ishlatiladi (iOS: SystemBars.swift, Android: SystemBars.java) —
 * yangi native plagin KERAK EMAS, mavjud ilova build'larida ham ishlaydi. Ikonkalarni tizim chizadi, HTML'da qayta ishlanmaydi.
 *   'DARK'    = qorong'i fon ustida OQ ikonkalar (muqova rasmi ustida)
 *   'DEFAULT' = tizim mavzusiga ko'ra (oq fon ustida qora)
 * Xato (juda eski native build) jim yutiladi — ilova buzilmaydi, faqat yuqori soya yordam beradi.
 */
import { Capacitor, SystemBars, SystemBarsStyle, SystemBarType } from '@capacitor/core';

/** Muqova orqa foni (RestaurantHeader.css .rp-hero) — Telegram tepa qismi uchun to'q rang */
export const HERO_TOP_COLOR = '#1d1a16';

// telegram.js '@/api' ni import qiladi — dinamik (faqat brauzerda, xato jim yutiladi; node testlarida alias yo'q)
const tg = (fn) => { import('./telegram.js').then((m) => m[fn]?.(...(fn === 'setTelegramHeaderTone' ? [HERO_TOP_COLOR] : []))).catch(() => {}); };
const isNative = () => { try { return Capacitor.isNativePlatform(); } catch { return false; } };

async function setStyle(style) {
  if (!isNative()) return false;
  try { await SystemBars.setStyle({ style, bar: SystemBarType.StatusBar }); return true; } catch { return false; }
}

/** Qorong'i fon ustida: ikonkalar OQ. Qaytaruvchi funksiya oldingi holatni (tizim rangi) tiklaydi. */
export function lightStatusBarIcons() {
  setStyle(SystemBarsStyle.Dark);          // iOS/Android ilova
  tg('setTelegramHeaderTone');             // Telegram Mini App (boshqa kanalda hech narsa qilmaydi)
  return () => { setStyle(SystemBarsStyle.Default); tg('restoreTelegramHeaderTone'); };
}

export const _setStyleForTest = setStyle;
