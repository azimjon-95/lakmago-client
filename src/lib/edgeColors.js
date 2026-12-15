/**
 * Android: oyna foni (tizim panellari ostida, WebView chizmaydigan chet) rangini sahifa foniga moslash.
 * Sabab: WebView <140 yoki viewport-fit aniqlanmasa Capacitor SystemBars WebView'ni panellar balandligicha ichkariga suradi —
 * qishki fon (position: fixed) faqat WebView ichini qoplaydi, chetda oq oyna foni qolardi.
 * Faqat Android ilovada; iOS/veb/Telegram'da va eski native build'da (plagin yo'q) jim hech narsa qilmaydi.
 * Qaytaruvchi funksiya oldingi (oq) fonni tiklaydi.
 */
import { Capacitor, registerPlugin } from '@capacitor/core';

const EdgeColors = registerPlugin('EdgeColors');
const isAndroid = () => { try { return Capacitor.getPlatform() === 'android' && Capacitor.isNativePlatform(); } catch { return false; } };

export function paintWindowEdges(top, bottom) {
  if (!isAndroid()) return () => {};
  try { EdgeColors.set({ top, bottom }).catch(() => {}); } catch { /* eski build */ }
  return () => { try { EdgeColors.reset().catch(() => {}); } catch { /* eski build */ } };
}

/** newyear-bg.webp tepa va past qatori o'rtacha rangi (Home.css bilan bir xil) */
export const NY_EDGE_TOP = '#374E61';
export const NY_EDGE_BOTTOM = '#9FC9F9';
