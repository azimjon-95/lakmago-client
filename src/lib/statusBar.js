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

/*
 * Splash (to'q fon) turganda ikonkalar OQ — native tomon shunday boshlaydi (capacitor.config.ts → SystemBars.style 'DARK').
 * Sahifa shu paytda o'z rangini so'rasa, eslab qolinadi va splash yopilganda qo'llanadi.
 */
let splash = true;
let light = 0;       // hozir oq ikonka so'rab turgan sahifa qismlari soni
const sync = () => { if (!splash) setStyle(light > 0 ? SystemBarsStyle.Dark : SystemBarsStyle.Default); };
export function splashStatusBar(on) {
  splash = on;
  if (on || !isNative()) return;
  // Pastki navigatsiya paneli ham (config ikkalasini oq qilgan)
  try { SystemBars.setStyle({ style: SystemBarsStyle.Default, bar: SystemBarType.NavigationBar }).catch(() => {}); } catch { /* eski build */ }
  sync();
}

/** Qorong'i fon ustida: ikonkalar OQ. Qaytaruvchi funksiya oldingi holatni (tizim rangi) tiklaydi. */
export function lightStatusBarIcons() {
  light += 1; sync();                      // iOS/Android ilova
  tg('setTelegramHeaderTone');             // Telegram Mini App (boshqa kanalda hech narsa qilmaydi)
  return () => { light -= 1; sync(); tg('restoreTelegramHeaderTone'); };
}

export const _setStyleForTest = setStyle;
