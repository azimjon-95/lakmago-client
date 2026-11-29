import { Capacitor } from '@capacitor/core';
import { isNativeApp, clientReady } from './clientInfo';
import { api } from '@/api';

/*
 * ═══════════════════════════════════════════════════════════
 * TAOM TAKLIFLARI PUSH'I — faqat iOS / Android ilova
 * ═══════════════════════════════════════════════════════════
 *
 * STANDART — YOQIQ (egasi qarori, 2026-11-29): mijoz ŏzi ŏçirmagan bŏlsa (OPTIN_KEY !== '0') taom takliflari yoqiq.
 *   Baribir OS bildirişnoma ruxsati kerak — u bŏlmasa heç narsa yuborilmaydi (ruxsat faqat oyna yoki tugma orqali sŏraladi).
 *   "Hozir emas" yoki Profil'da ŏçiriş — aniq tanlov, hurmat qilinadi ('0').
 * Rozilik (Apple 4.5.4: reklama push'i faqat ilova içidagi aniq rozilik bilan va ŏçiriş imkoni bilan):
 *   • ilova birinçi oçilganda BIR MARTA oyna (components/PromoPush) — "Ha" bosilsagina OS ruxsati sŏraladi;
 *     "Hozir emas" — boşqa sŏralmaydi (Profil → "Taom takliflari" tugmasidan yoqiladi);
 *   • oyna ilovani BLOKLAMAYDI (guest-first, CLAUDE.md 2-qoida istisnosi — egasi qarori 2026-11-26).
 * Server (lakmago-server services/promoPush.js) kuniga kŏpi bilan 2 ta yuboradi: tuşlik va kechki.
 * Bosilganda: ilova oçiladi va ŏşa taom sahifasi (/food/:id); "oçildi" serverga belgilanadi.
 * Token logga yozilmaydi.
 */
export const ASKED_KEY = 'lokma_push_asked_v1';   // rozilik oynasi kŏrsatilganmi
export const OPTIN_KEY = 'lokma_push_optin_v1';   // '1' — rozi, '0' — rozi emas
const LANG_KEY = 'lokmago_lang';

const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } };

/** Ilovadagi native build'da push plagini bormi (eski build'da yŏq — tugma "yañilañ" deydi) */
export function pushAvailable() {
  if (!isNativeApp()) return false;
  try { return Capacitor.isPluginAvailable('PushNotifications'); } catch { return false; }
}

/** Native çaqiruv heç qaçon tugmani "qotirib" qŏymasin */
const withTimeout = (p, ms, fallback) => Promise.race([
  Promise.resolve(p).catch(() => fallback),
  new Promise((r) => setTimeout(() => r(fallback), ms)),
]);

let PN = null;
async function plugin() {
  if (!PN) PN = (await import('@capacitor/push-notifications')).PushNotifications;
  return PN;
}

/** Faqat ilova içidagi xavfsiz yŏllar (bildirishnomadagi url'ga kŏr-kŏrona işonilmaydi) */
export function safePushUrl(u) {
  return typeof u === 'string' && /^\/(food|restaurant)\/[A-Za-z0-9_-]{6,40}$/.test(u) ? u : null;
}

let navigateFn = null;
let pendingUrl = null;
/** App içidan: router tayyor bŏlgaç çaqiriladi (sovuq oçilişda kutib turgan url darhol oçiladi) */
export function setPushNavigator(fn) {
  navigateFn = fn;
  if (fn && pendingUrl) { const u = pendingUrl; pendingUrl = null; fn(u); }
}

const lang = () => (['uz', 'uzc', 'ru'].includes(read(LANG_KEY)) ? read(LANG_KEY) : 'uz');
const CHANNEL_NAME = { uz: 'Taom takliflari', uzc: 'Таом таклифлари', ru: 'Предложения блюд' };
const CHANNEL_DESC = {
  uz: 'Kuniga kŏpi bilan 2 marta — tuşlik va keçki ovqat paytida',
  uzc: 'Кунига кўпи билан 2 марта — тушлик ва кечки овқат пайтида',
  ru: 'Не чаще 2 раз в день — в обед и к ужину',
};

let context = { district: '' };
/** App: til/tuman ŏzgarganda (serverga ham yuboriladi, faqat rozi bŏlsa) */
export function setPushContext(next) { context = { ...context, ...next }; }

async function ensureChannel() {
  try {
    const { Capacitor } = await import('@capacitor/core');
    if (Capacitor.getPlatform() !== 'android') return;
    const P = await plugin();
    // importance 3 = DEFAULT (ovoz bor, ekranni bosib çiqmaydi) — reklama uçun tŏğri daraja
    await P.createChannel({ id: 'promo', name: CHANNEL_NAME[lang()], description: CHANNEL_DESC[lang()], importance: 3, visibility: 1 });
  } catch { /* */ }
}

async function onToken(token) {
  if (!isOptedIn() || !token) return;
  await clientReady;
  // Tarmoq uzilsa token serverga yetmay qolmasin: 4 uriniş (2 s, 8 s, 30 s), keyin keyiñi oçilişda
  for (let i = 0; i < 4; i++) {
    try {
      await api.registerPush({ token, lang: lang(), district: context.district || '', optIn: true, permission: 'granted' });
      return;
    } catch {
      if (!isOptedIn()) return;
      await new Promise((r) => setTimeout(r, [2000, 8000, 30000][i] || 0));
    }
  }
}

export async function permissionState() {
  if (!pushAvailable()) return 'unsupported';
  const r = await withTimeout((async () => (await (await plugin()).checkPermissions()).receive)(), 5000, 'unknown');
  return r || 'unknown';
}

let booted = false;
/** main.jsx — render'dan OLDIN: bosilgan bildirişnoma (sovuq oçiliş) yŏqolmasin */
export async function pushBoot() {
  if (!pushAvailable() || booted) return;
  booted = true;
  try {
    const P = await plugin();
    await P.addListener('registration', (t) => { onToken(t?.value); });
    await P.addListener('registrationError', () => { /* jim */ });
    await P.addListener('pushNotificationActionPerformed', (a) => {
      const d = a?.notification?.data || {};
      if (d.type !== 'promo') return;
      if (d.pp) clientReady.then(() => api.pushOpened({ pp: String(d.pp) })).catch(() => {});
      const url = safePushUrl(d.url);
      if (!url) return;
      if (navigateFn) navigateFn(url); else pendingUrl = url;
    });
    // Rozi va ruxsat bor — tokenni har oçilişda yañilaymiz (FCM tokeni ŏzgarişi mumkin)
    if (isOptedIn() && (await permissionState()) === 'granted') {
      await ensureChannel();
      await P.register();
    }
  } catch { /* plagin yŏq (eski native build) — jim */ }
}

/** Rozilik oynasini kŏrsatiş kerakmi (bir marta, faqat ilova, OS hali sŏramagan) */
export async function shouldAskConsent() {
  if (!pushAvailable() || read(ASKED_KEY)) return false;
  const p = await permissionState();
  return p === 'prompt' || p === 'prompt-with-rationale';
}

/** "Ha" — OS ruxsati sŏraladi. @returns 'granted' | 'denied' */
export async function acceptConsent() {
  write(ASKED_KEY, '1');
  write(OPTIN_KEY, '1');
  try {
    const P = await plugin();
    // OS oynasi mijoz javobini kutadi — vaqt çegarasi uzun (u ŏylab turişi mumkin)
    const r = await withTimeout(P.requestPermissions(), 120_000, null);
    if (r?.receive === 'granted') {
      await ensureChannel();
      await withTimeout(P.register(), 8000, null);
      return 'granted';
    }
  } catch { /* */ }
  // OS rad etdi: tanlov '1' qoladi — mijoz keyin sozlamalardan ruxsat bersa, takliflar ŏzi işlaydi
  return 'denied';
}

/** "Hozir emas" — boşqa sŏralmaydi */
export function declineConsent() {
  write(ASKED_KEY, '1');
  write(OPTIN_KEY, '0');
}

/** Standart YOQIQ: faqat mijoz aniq ŏçirgan bŏlsa ('0') — ŏçiq */
export const isOptedIn = () => read(OPTIN_KEY) !== '0';

/**
 * Profil tugmasi. Yoqiş: ruxsat yŏq bŏlsa sŏraladi; rad etilgan bŏlsa — sozlamalar ochiladi.
 * @returns 'on' | 'off' | 'settings' | 'denied'
 */
export async function setOptIn(on) {
  if (!isNativeApp()) return 'off';
  if (!pushAvailable()) return 'unavailable';
  if (!on) {
    write(OPTIN_KEY, '0');
    withTimeout(clientReady, 3000, null).then(() => api.pushPrefs({ optIn: false })).catch(() => {});
    return 'off';
  }
  write(ASKED_KEY, '1');
  const p = await permissionState();
  if (p === 'denied') {
    try {
      const { NativeSettings, AndroidSettings, IOSSettings } = await import('capacitor-native-settings');
      write(OPTIN_KEY, '1');
      await withTimeout(NativeSettings.open({ optionAndroid: AndroidSettings.AppNotification, optionIOS: IOSSettings.App }), 5000, null);
      return 'settings';
    } catch { return 'denied'; }
  }
  if (p !== 'granted') {
    const r = await acceptConsent();
    return r === 'granted' ? 'on' : 'denied';
  }
  write(OPTIN_KEY, '1');
  await ensureChannel();
  try { await withTimeout((await plugin()).register(), 8000, null); } catch { /* */ }
  withTimeout(clientReady, 3000, null).then(() => api.pushPrefs({ optIn: true })).catch(() => {});
  return 'on';
}

/** Til/tuman/hisob ŏzgardi — rozi bŏlsa tokenni qayta yuboramiz (userId va til yañilanadi) */
export async function refreshPushRegistration() {
  if (!pushAvailable() || !isOptedIn()) return;
  if ((await permissionState()) !== 'granted') return;
  try { await (await plugin()).register(); } catch { /* */ }
}
