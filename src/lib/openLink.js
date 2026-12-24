/*
 * TASHQI HAVOLA — iOS / Android ilova, Telegram va oddiy brauzerda BIR XIL ishlaydi.
 *
 * NIMA UCHUN: `window.open(url, '_blank')` iOS (WKWebView) va Android ilova ichida JIM bloklanadi — tugma
 * bosiladi-yu, hech narsa bo'lmaydi. Bundan tashqari `telegram-web-app.js` ilovada ham yuklanadi, shuning uchun
 * `Telegram.WebApp.openLink` mavjud ko'rinadi, lekin Telegram tashqarisida u ham oddiy window.open'ga tushadi.
 * Shu sababli yo'l MUHITGA qarab tanlanadi, SDK mavjudligiga qarab EMAS:
 *
 *   • Telegram Mini App → tg.openTelegramLink (t.me) / tg.openLink (qolgani)  — avvalgidek
 *   • iOS/Android ilova → t.me, xarita va boshqa ilovaga o'tuvchi havolalar tizim orqali (universal link:
 *                         Telegram/Xarita ilovasi ochiladi); oddiy sayt — ilova ichidagi brauzer (@capacitor/browser)
 *   • oddiy brauzer     → yangi oyna — avvalgidek
 *
 * Yangi plagin QO'SHILMAGAN (mavjud @capacitor/browser) — native izi o'zgarmaydi, jim yangilanish ishlayveradi.
 * To'lov havolasi (CartPage.openPaymentUrl) BU YERGA ULANMAGAN — u alohida sozlangan (CLAUDE.md 2-qoida).
 */
import { isNativeApp } from './clientInfo';

const TG_HOST = /^https?:\/\/(t|telegram)\.me\//i;
/** Tizim ochishi kerak bo'lgan havolalar: mos ilova bo'lsa shu ilovada ochiladi */
const SYSTEM_HOST = /^https?:\/\/((t|telegram)\.me|wa\.me|api\.whatsapp\.com|maps\.apple\.com|(www\.)?google\.[a-z.]+\/maps|yandex\.[a-z.]+\/maps|2gis\.[a-z.]+)\b/i;

function inTelegram() {
  const tg = window.Telegram?.WebApp;
  if (!tg) return false;
  return Boolean(tg.initData) || Boolean(tg.platform && tg.platform !== 'unknown');
}

function viaSystem(url) {
  try { window.location.href = url; return true; } catch { return false; }
}

function nativeOpen(url) {
  const web = /^https?:\/\//i.test(url);
  if (!web || SYSTEM_HOST.test(url)) return viaSystem(url);
  import('@capacitor/browser')
    .then(({ Browser }) => Browser.open({ url }))
    .catch(() => viaSystem(url));
  return true;
}

/** Ilova ichidagi sahifa ("/...") bu yerga kelmaydi — chaqiruvchi `navigate`ni o'zi ishlatadi. */
export function openLink(url) {
  if (!url || typeof url !== 'string') return false;
  if (isNativeApp()) return nativeOpen(url);
  if (inTelegram()) {
    const tg = window.Telegram.WebApp;
    try {
      if (TG_HOST.test(url) && tg.openTelegramLink) { tg.openTelegramLink(url); return true; }
      if (tg.openLink) { tg.openLink(url); return true; }
    } catch { /* pastdagi zaxira */ }
  }
  try { window.open(url, '_blank', 'noopener'); return true; } catch { return false; }
}
