/**
 * Tizim status bar (soat, antenna, Wi-Fi, batareya) ikonkalari rangini sahifa fon rasmiga moslash.
 * Faqat iOS/Android ilovada ishlaydi; veb va Telegram'da hech narsa qilmaydi.
 *
 * Muqova (restoran sahifasi) status bar OSTIDAN boshlanadi va qorong'i rasm bo'ladi — oq ikonkalar kerak ('DARK' =
 * "qorong'i fon uchun" = ikonkalar oq). Sahifadan chiqqach 'DEFAULT' (tizim mavzusiga ko'ra) qaytariladi.
 *
 * XAVFSIZ ORQAGA MOSLIK: @capacitor/status-bar native plagini faqat YANGI native build'da bor. Eski ilovada chaqiruv
 * "not implemented" bilan rad etiladi — jim yutiladi, ilova buzilmaydi (shunda faqat yuqori soya yordam beradi).
 */
import { Capacitor, registerPlugin } from '@capacitor/core';

const StatusBar = registerPlugin('StatusBar');
const isNative = () => { try { return Capacitor.isNativePlatform(); } catch { return false; } };

async function setStyle(style) {
  if (!isNative()) return false;
  try { await StatusBar.setStyle({ style }); return true; } catch { return false; }   // eski native build — plagin yo'q
}

/** Qorong'i fon ustida: ikonkalar OQ. Qaytaruvchi funksiya — oldingi holatni tiklaydi. */
export function lightStatusBarIcons() {
  setStyle('DARK');
  return () => { setStyle('DEFAULT'); };
}

export const _setStyleForTest = setStyle;
