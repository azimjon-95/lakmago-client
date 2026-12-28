import { Capacitor } from '@capacitor/core';
import { isNativeApp, clientReady } from './clientInfo';
import { api } from '@/api';

/*
 * ═══════════════════════════════════════════════════════════
 * TAOM TAKLIFLARI PUSH'I — faqat iOS / Android ilova
 * ═══════════════════════════════════════════════════════════
 *
 * STANDART — YOQIQ (egasi qarori, 2026-11-29): mijoz o'zi o'chirmagan bo'lsa (OPTIN_KEY !== '0') taom takliflari yoqiq.
 *   Baribir OS bildirishnoma ruxsati kerak — u bo'lmasa hech narsa yuborilmaydi (ruxsat ilova ochilganda tizim oynasi yoki Profil tugmasi orqali so'raladi).
 *   Profil'da o'chirish — aniq tanlov, hurmat qilinadi ('0').
 * Rozilik (egasi qarori, 2026-12-24): ilova ochilgandan keyin BIR MARTA tizimning O'Z bildirishnoma oynasi chiqadi
 *   (iOS/Android) — ilova ichidagi oraliq oyna YO'Q. «Ruxsat berish» bosilsa takliflar yoqiladi ('1'), rad etilsa hech narsa
 *   yuborilmaydi; keyin faqat Profil → «Taom takliflari» orqali. Oyna ilovani BLOKLAMAYDI (guest-first istisnosi).
 *   Eslatma (Apple 4.5.4): reklama push'i uchun ilova ichida alohida rozilik matni yo'q — Profil'da o'chirish tugmasi saqlangan.
 * Server (lakmago-server services/promoPush.js) kuniga ko'pi bilan 2 ta yuboradi: tushlik va kechki.
 * Bosilganda: ilova ochiladi va o'sha taom sahifasi (/food/:id); "ochildi" serverga belgilanadi.
 * Token logga yozilmaydi.
 */
export const ASKED_KEY = 'lokma_push_asked_v1';   // rozilik oynasi ko'rsatilganmi
export const OPTIN_KEY = 'lokma_push_optin_v1';   // '1' — rozi, '0' — rozi emas

const LANG_KEY = 'lokmago_lang';

const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } };

/** Ilovadagi native build'da push plagini bormi (eski build'da yo'q — tugma "yangilang" deydi) */
export function pushAvailable() {
  if (!isNativeApp()) return false;
  try { return Capacitor.isPluginAvailable('PushNotifications'); } catch { return false; }
}

/** Native chaqiruv hech qachon tugmani "qotirib" qo'ymasin */
const withTimeout = (p, ms, fallback) => Promise.race([
  Promise.resolve(p).catch(() => fallback),
  new Promise((r) => setTimeout(() => r(fallback), ms)),
]);

let PN = null;
/*
 * ⚠️ Plaginni async funksiyadan TO'G'RIDAN-TO'G'RI qaytarmang va `await` qilmang: Capacitor proxy'sida `then` bor deb
 * ko'rinadi, JS uni promise deb chaqiradi va `await` HECH QACHON tugamaydi (2026-12: shu sabab birorta token yozilmagan).
 * Shuning uchun { P } qutisida qaytariladi.
 */
async function plugin() {
  if (!PN) PN = (await import('@capacitor/push-notifications')).PushNotifications;
  return { P: PN };
}

/** Buyurtma push'i: faqat kuzatuv sahifasi */
export function safeOrderUrl(u) {
  return typeof u === 'string' && /^\/order\/track\/[a-f\d]{24}$/i.test(u) ? u : null;
}
export const ORDER_PUSH_EVENT = 'lokma:order-push';

/*
 * Android kanallari (buyurtma): 'orders' — yuqori ahamiyat, o'z ovozi (res/raw/courier.wav — «Kuryer yo'lga chiqdi», «yetib keldi»);
 * 'orders_live' — ovozsiz, qulf ekranida ko'rinadigan, kuryer yaqinlashgani sari yangilanadigan bildirishnoma (server: orderPush.js).
 * Kanal bir marta yaratiladi; ovoz fayli eski build'da bo'lmasa Android standart ovozini chaladi.
 */
const ORDERS_CH = {
  uz: ['Buyurtma holati', 'Kuryer yo‘lga chiqqani va yetib kelgani', 'Kuryer yo‘lda (jonli)', 'Kuryer necha daqiqada yetib kelishi'],
  uzc: ['Буюртма ҳолати', 'Курьер йўлга чиққани ва етиб келгани', 'Курьер йўлда (жонли)', 'Курьер неча дақиқада етиб келиши'],
  ru: ['Статус заказа', 'Курьер выехал и прибыл', 'Курьер в пути (live)', 'Через сколько минут приедет курьер'],
};
export async function ensureOrderChannels() {
  try {
    if (Capacitor.getPlatform() !== 'android') return;
    const { P } = await plugin();
    const [n1, d1, n2, d2] = ORDERS_CH[lang()];
    await P.createChannel({ id: 'orders', name: n1, description: d1, importance: 5, visibility: 1, sound: 'courier.wav', vibration: true, lights: true, lightColor: '#FF5A00' });
    await P.createChannel({ id: 'orders_live', name: n2, description: d2, importance: 2, visibility: 1, vibration: false });
  } catch { /* */ }
}

/** Faqat ilova ichidagi xavfsiz yo'llar (bildirishnomadagi url'ga ko'r-ko'rona ishonilmaydi) */
export function safePushUrl(u) {
  return typeof u === 'string' && /^\/(food|restaurant)\/[A-Za-z0-9_-]{6,40}$/.test(u) ? u : null;
}

/*
 * "Yangi versiya chiqdi" bildirishnomasi (server services/storeWatch.js, type: 'update'): bosilganda ilova ochiladi va
 * yangilanish oynasi "Keyinroq"ga qaramay darhol tekshiriladi (components/AppUpdate). Sovuq ochilishda AppUpdate hali
 * yo'q — belgi qoladi, AppUpdate o'zi oladi (consumeUpdatePush).
 */
export const UPDATE_PUSH_EVENT = 'lokma:update-push';
let updatePushPending = false;
export function consumeUpdatePush() {
  const v = updatePushPending;
  updatePushPending = false;
  return v;
}

let navigateFn = null;
let pendingUrl = null;
/** App ichidan: router tayyor bo'lgach chaqiriladi (sovuq ochilishda kutib turgan url darhol ochiladi) */
export function setPushNavigator(fn) {
  navigateFn = fn;
  if (fn && pendingUrl) { const u = pendingUrl; pendingUrl = null; fn(u); }
}

const lang = () => (['uz', 'uzc', 'ru'].includes(read(LANG_KEY)) ? read(LANG_KEY) : 'uz');
const CHANNEL_NAME = { uz: 'Taom takliflari', uzc: 'Таом таклифлари', ru: 'Предложения блюд' };
const CHANNEL_DESC = {
  uz: 'Kuniga ko‘pi bilan 2 marta — tushlik va kechki ovqat paytida',
  uzc: 'Кунига кўпи билан 2 марта — тушлик ва кечки овқат пайтида',
  ru: 'Не чаще 2 раз в день — в обед и к ужину',
};

let context = { district: '' };
/** App: til/tuman o'zgarganda (serverga ham yuboriladi, faqat rozi bo'lsa) */
export function setPushContext(next) { context = { ...context, ...next }; }

async function ensureChannel() {
  try {
    const { Capacitor } = await import('@capacitor/core');
    if (Capacitor.getPlatform() !== 'android') return;
    const { P } = await plugin();
    // importance 3 = DEFAULT (ovoz bor, ekranni bosib chiqmaydi) — reklama uchun to'g'ri daraja
    await P.createChannel({ id: 'promo', name: CHANNEL_NAME[lang()], description: CHANNEL_DESC[lang()], importance: 3, visibility: 1 });
  } catch { /* */ }
}

/*
 * Token har doim (OS ruxsati bo'lsa) serverga yoziladi — BUYURTMA holati push'i («Kuryer yo'lga chiqdi», lib/orderAlerts.js)
 * reklama tanloviga bog'liq emas (tranzaksion xabar). Takliflar tanlovi:
 *   '1' → optIn: true;  '0' → optIn: false;  tanlanmagan → umuman yuborilmaydi (server promoOptIn'ni o'zgartirmaydi).
 *   Ruxsati bor, tanlovi yo'q qurilma keyingi ochilishda '1' bo'ladi (adoptGrantedPermission).
 */
async function onToken(token) {
  if (!token) return;
  await clientReady;
  const choice = read(OPTIN_KEY);
  const optIn = choice === '1' ? { optIn: true } : choice === '0' ? { optIn: false } : {};
  // Tarmoq uzilsa token serverga yetmay qolmasin: 4 urinish (2 s, 8 s, 30 s), keyin keyingi ochilishda
  for (let i = 0; i < 4; i++) {
    try {
      await api.registerPush({ token, lang: lang(), district: context.district || '', ...optIn, permission: 'granted' });
      return;
    } catch {
      await new Promise((r) => setTimeout(r, [2000, 8000, 30000][i] || 0));
    }
  }
}

export async function permissionState() {
  if (!pushAvailable()) return 'unsupported';
  const r = await withTimeout((async () => (await (await plugin()).P.checkPermissions()).receive)(), 5000, 'unknown');
  return r || 'unknown';
}

let booted = false;
/** main.jsx — render'dan OLDIN: bosilgan bildirishnoma (sovuq ochilish) yo'qolmasin */
export async function pushBoot() {
  if (!pushAvailable() || booted) return;
  booted = true;
  try {
    const { P } = await plugin();
    await P.addListener('registration', (t) => { onToken(t?.value); });
    await P.addListener('registrationError', () => { /* jim */ });
    // Ilova ochiq turganda kelgan buyurtma push'i — ilova ichida banner + ovoz (lib/orderAlerts.js)
    await P.addListener('pushNotificationReceived', (n) => {
      const d = n?.data || {};
      if (d.type === 'order') { try { window.dispatchEvent(new CustomEvent(ORDER_PUSH_EVENT, { detail: { ...d, title: n.title, body: n.body } })); } catch { /* */ } }
    });
    await P.addListener('pushNotificationActionPerformed', (a) => {
      const d = a?.notification?.data || {};
      // Buyurtma («Kuryer yo'lga chiqdi»): kuzatuv sahifasi — jonli xarita
      if (d.type === 'order') {
        const url = safeOrderUrl(d.url);
        if (!url) return;
        if (navigateFn) navigateFn(url); else pendingUrl = url;
        return;
      }
      // «LokmaGo sizga keshbek berdi»: Profil — bonus balansi kartasi
      if (d.type === 'bonus') {
        if (navigateFn) navigateFn('/profile'); else pendingUrl = '/profile';
        return;
      }
      if (d.type === 'update') {
        updatePushPending = true;
        try { window.dispatchEvent(new Event(UPDATE_PUSH_EVENT)); } catch { /* */ }
        return;
      }
      if (d.type !== 'promo') return;
      if (d.pp) clientReady.then(() => api.pushOpened({ pp: String(d.pp) })).catch(() => {});
      const url = safePushUrl(d.url);
      if (!url) return;
      if (navigateFn) navigateFn(url); else pendingUrl = url;
    });
    // Ruxsat bor — tokenni har ochilishda yangilaymiz (FCM tokeni o'zgarishi mumkin; buyurtma push'i uchun ham kerak)
    const perm = await permissionState();
    if (perm === 'granted') {
      adoptGrantedPermission(perm); // register() dan OLDIN — token optIn bilan ketsin
      await ensureChannel();
      await ensureOrderChannels();
      await P.register();
    }
  } catch { /* plagin yo'q (eski native build) — jim */ }
}

/**
 * OS ruxsati ALLAQACHON bor, lekin takliflar bo'yicha tanlov yo'q (Android 12 va eski — ruxsat o'z-o'zidan bor;
 * buyurtma xabariga ruxsat berganlar; tizim sozlamasidan yoqqanlar) — tizim oynasi ularga chiqmaydi, shuning uchun
 * obunaga yoziladi (egasi qarori, 2026-12-24). Profil'da o'chirgan ('0') mijozga tegilmaydi.
 */
export function adoptGrantedPermission(perm) {
  if (perm !== 'granted' || read(OPTIN_KEY) !== null) return false;
  write(ASKED_KEY, '1');
  write(OPTIN_KEY, '1');
  return true;
}

/**
 * Ilova ochilganda tizim oynasini O'ZI chiqarish kerakmi: bir marta (ASKED_KEY), faqat ilova, OS hali so'ramagan,
 * mijoz oldin Profil'da aniq o'chirmagan bo'lsa. OS rad etgan bo'lsa tizim oynasini qayta chaqirib bo'lmaydi.
 */
export async function shouldAutoAskOs() {
  if (!pushAvailable() || read(ASKED_KEY)) return false;
  if (read(OPTIN_KEY) === '0') return false;
  const p = await permissionState();
  return p === 'prompt' || p === 'prompt-with-rationale';
}

/** Tizim oynasini ko'rsatadi (ilova ochilganda avtomatik; Profil tugmasi ham shuni ishlatadi). @returns 'granted' | 'denied' */
export async function acceptConsent() {
  write(ASKED_KEY, '1');
  write(OPTIN_KEY, '1');
  try {
    const { P } = await plugin();
    // OS oynasi mijoz javobini kutadi — vaqt chegarasi uzun (u o'ylab turishi mumkin)
    const r = await withTimeout(P.requestPermissions(), 120_000, null);
    if (r?.receive === 'granted') {
      await ensureChannel();
      await ensureOrderChannels();
      await withTimeout(P.register(), 8000, null);
      return 'granted';
    }
  } catch { /* */ }
  // OS rad etdi: tanlov '1' qoladi — mijoz keyin sozlamalardan ruxsat bersa, takliflar o'zi ishlaydi
  return 'denied';
}

/** Standart YOQIQ: faqat mijoz aniq o'chirgan bo'lsa ('0') — o'chiq */
export const isOptedIn = () => read(OPTIN_KEY) !== '0';

/**
 * Haqiqatan obunami: server faqat aniq «Ha» ('1') + OS ruxsati bor qurilmaga yuboradi. Profil tugmasi SHUNI ko'rsatadi —
 * aks holda tugma «yoqiq» turib, bildirishnoma hech qachon kelmasdi (tanlanmagan holat serverda obuna emas).
 */
export const isSubscribed = (perm) => read(OPTIN_KEY) === '1' && perm === 'granted';

/**
 * Profil tugmasi. Yoqish: ruxsat yo'q bo'lsa so'raladi; rad etilgan bo'lsa — sozlamalar ochiladi.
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
  try { await withTimeout((await plugin()).P.register(), 8000, null); } catch { /* */ }
  withTimeout(clientReady, 3000, null).then(() => api.pushPrefs({ optIn: true })).catch(() => {});
  return 'on';
}

/** Til/tuman/hisob o'zgardi — rozi bo'lsa tokenni qayta yuboramiz (userId va til yangilanadi) */
export async function refreshPushRegistration() {
  if (!pushAvailable()) return;
  if ((await permissionState()) !== 'granted') return;
  try { await (await plugin()).P.register(); } catch { /* */ }
}

/*
 * ═══ BUYURTMA HOLATI UCHUN RUXSAT (tranzaksion nuqtada — buyurtma berilgandan keyin, kuzatuv sahifasida) ═══
 * Reklama roziligidan ALOHIDA: faqat OS ruxsati so'raladi va token yoziladi; reklama tanlovi (OPTIN_KEY) o'zgarmaydi.
 * Bir marta so'raladi (rad etsa — qayta so'ralmaydi, Profil'dagi tugma orqali yoqiladi). Ilova ochilishida EMAS (CLAUDE.md 2-qoida).
 */
export const ORDER_ASK_KEY = 'lokma_order_push_asked_v1';
export async function shouldAskOrderAlerts() {
  if (!pushAvailable() || read(ORDER_ASK_KEY)) return false;
  const p = await permissionState();
  return p === 'prompt' || p === 'prompt-with-rationale';
}
/** @returns 'granted' | 'denied' */
export async function acceptOrderAlerts() {
  write(ORDER_ASK_KEY, '1');
  try {
    const { P } = await plugin();
    const r = await withTimeout(P.requestPermissions(), 120_000, null);
    if (r?.receive === 'granted') {
      await ensureOrderChannels();
      await withTimeout(P.register(), 8000, null);
      return 'granted';
    }
  } catch { /* */ }
  return 'denied';
}
export function declineOrderAlerts() { write(ORDER_ASK_KEY, '1'); }
