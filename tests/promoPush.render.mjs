/*
 * TAOM TAKLIFLARI PUSH'I (ilova tomoni, 2026-11-26)
 *  [1] Rozilik oynasi: bildirishnoma namunasi, aniq rozilik matni (Apple 4.5.4), "Ha" / "Hozir emas"
 *  [2] Xavfsizlik: bildirishnomadagi url — faqat ilova ichidagi taom/restoran yo'li
 *  [3] Ulanish: pushBoot render'dan oldin; App'da ko'prik; profil tugmasi; native sozlamalar (iOS/Android)
 *  [4] i18n 3 til muvozanati
 * npm run test:promo-push
 */
import { createServer } from 'vite';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { readFileSync, existsSync } from 'node:fs';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
globalThis.window = globalThis.window || { localStorage: globalThis.localStorage };
globalThis.window.localStorage = globalThis.localStorage;

const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } });
let failed = 0;
const check = (name, cond, extra = '') => { console.log((cond ? '  ✓ ' : '  ✗ FAIL: ') + name + (cond ? '' : ` ${extra}`)); if (!cond) failed += 1; };
const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

try {
  const { I18nProvider } = await server.ssrLoadModule('/src/i18n/index.jsx');
  const { translations } = await server.ssrLoadModule('/src/i18n/translations.js');
  const { PushConsentSheet } = await server.ssrLoadModule('/src/components/PromoPush/PromoPush.jsx');
  const { PushToggle } = await server.ssrLoadModule('/src/components/PromoPush/PushToggle.jsx');
  const lib = await server.ssrLoadModule('/src/lib/promoPush.js');
  const wrap = (el) => renderToString(React.createElement(I18nProvider, null, el));

  console.log('\n[1] Rozilik oynasi');
  const html = wrap(React.createElement(PushConsentSheet, { onDone() {} }));
  const text = html.replace(/<!-- -->/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');
  check('dialog (aria-modal) va sarlavha', html.includes('role="dialog"') && html.includes('aria-modal="true"') && text.includes(translations.uz.pushAskTitle));
  check('namuna bildirishnoma: ilova nomi, sarlavha, matn', text.includes('Lokma Go') && text.includes(translations.uz.pushPreviewTitle) && text.includes('35 000'));
  check('aniq rozilik: chastota (2 marta) va o‘chirish joyi aytilgan', /2 marta/.test(text) && /Profilda o'chirasiz/.test(text));
  check('"Ha, yuboring" va "Hozir emas" tugmalari', text.includes('Ha, yuboring') && text.includes('Hozir emas'));
  check('vebda profil tugmasi chizilmaydi', wrap(React.createElement(PushToggle)) === '');

  console.log('\n[2] Bildirishnoma url xavfsizligi');
  check('taom va restoran yo‘li qabul qilinadi', lib.safePushUrl('/food/6a5ff4869a705be4489f06b6') && lib.safePushUrl('/restaurant/6a5ff4869a705be4489f06b6'));
  for (const bad of ['https://evil.uz', '//evil.uz/food/1', '/cart', '/food/../admin', 'javascript:alert(1)', '/food/', null, 42]) {
    check(`rad etiladi: ${String(bad)}`, lib.safePushUrl(bad) === null);
  }
  check('vebda rozilik so‘ralmaydi', (await lib.shouldAskConsent()) === false);
  check('vebda yoqish — o‘chiq qoladi', (await lib.setOptIn(true)) === 'off');

  console.log('\n[3] Ulanish');
  const main = src('src/main.jsx');
  check('pushBoot() render’dan OLDIN (sovuq ochilishda bosilgan bildirishnoma yo‘qolmaydi)', main.indexOf('pushBoot();') > 0 && main.indexOf('pushBoot();') < main.indexOf('createRoot('));
  const app = src('src/App.jsx');
  check('App: <PromoPush /> splash’dan keyin', /\{!showSplash && <PromoPush \/>\}/.test(app));
  check('Profil: <PushToggle />', src('src/pages/Profile/ProfilePage.jsx').includes('<PushToggle />'));
  const libSrc = src('src/lib/promoPush.js');
  // 2026-12-18: OS ruxsati faqat ikki TUGMADAN — reklama «Ha» (acceptConsent) va buyurtma holati «Ha, xabar bering» (acceptOrderAlerts, kuzatuv sahifasi)
  check('OS ruxsati faqat "Ha" tugmalaridan (reklama / buyurtma holati), boshqa joyda yo‘q', (libSrc.match(/requestPermissions\(/g) || []).length === 2 && /export async function acceptConsent/.test(libSrc) && /export async function acceptOrderAlerts[\s\S]*?requestPermissions/.test(libSrc));
  check('token yoziladi, reklama roziligi FAQAT aniq tanlov bilan (tanlanmagan — optIn yuborilmaydi)', /const optIn = choice === '1' \? \{ optIn: true \} : choice === '0' \? \{ optIn: false \} : \{\};/.test(libSrc) && !/optIn: true, permission/.test(libSrc));
  mem.delete('lokma_push_optin_v1');
  check('standart YOQIQ: mijoz tanlamagan bo‘lsa — yoqiq', lib.isOptedIn() === true);
  mem.set('lokma_push_optin_v1', '0');
  check('mijoz o‘chirgan bo‘lsa ("Hozir emas"/profil) — o‘chiq qoladi', lib.isOptedIn() === false);
  mem.delete('lokma_push_optin_v1');
  check('Profil kaliti: tanlanmagan holat — obuna EMAS', lib.isSubscribed('granted') === false);
  mem.set('lokma_push_optin_v1', '1');
  check('Profil kaliti: «Ha» + OS ruxsati — obuna', lib.isSubscribed('granted') === true && lib.isSubscribed('prompt') === false && lib.isSubscribed('denied') === false);
  mem.delete('lokma_push_optin_v1');
  check('Capacitor plagini async funksiyadan yalang‘och qaytarilmaydi (await osilib qoladi)', /return \{ P: PN \};/.test(libSrc) && !/return PN;/.test(libSrc) && !/const P = await plugin\(\)/.test(libSrc));
  check('native chaqiruvlar vaqt chegarasi bilan (tugma qotib qolmaydi)', /withTimeout\(/.test(libSrc) && !/disabled=\{busy\}/.test(src('src/components/PromoPush/PushToggle.jsx')));
  check('eski native build (plagin yo‘q) — "yangilang" holati', /pushAvailable\(\)/.test(src('src/components/PromoPush/PushToggle.jsx')) && /isPluginAvailable\('PushNotifications'\)/.test(libSrc));
  check('Android kanal id = server (promo)', libSrc.includes("id: 'promo'"));
  const delegate = src('ios/App/App/AppDelegate.swift');
  check('iOS: APNs token plaginga uzatiladi', delegate.includes('capacitorDidRegisterForRemoteNotifications') && delegate.includes('capacitorDidFailToRegisterForRemoteNotifications'));
  check('iOS: aps-environment entitlement', src('ios/App/App/App.entitlements').includes('aps-environment'));
  const manifest = src('android/app/src/main/AndroidManifest.xml');
  check('Android 13+: POST_NOTIFICATIONS ruxsati', manifest.includes('android.permission.POST_NOTIFICATIONS'));
  check('Android: bildirishnoma ikonkasi (oq siluet) va rang', manifest.includes('@drawable/ic_stat_lokma') && existsSync(new URL('../android/app/src/main/res/drawable/ic_stat_lokma.xml', import.meta.url)) && existsSync(new URL('../android/app/src/main/res/values/colors.xml', import.meta.url)));
  check('plagin o‘rnatilgan (native)', src('package.json').includes('"@capacitor/push-notifications"') && src('ios/App/CapApp-SPM/Package.swift').includes('CapacitorPushNotifications') && src('android/capacitor.settings.gradle').includes('capacitor-push-notifications'));

  console.log('\n[4] i18n');
  const keys = Object.keys(translations.uz).filter((k) => k.startsWith('push'));
  const miss = keys.filter((k) => !(k in translations.uzc) || !(k in translations.ru));
  check('push* kalitlari uchala tilda', keys.length >= 10 && miss.length === 0, miss.join(','));
  // 2026-12-14: "Hozir emas" — abadiy rad emas: 14 va 30 kundan keyin yana, jami 3 marta
  const D = 86_400_000; const t0 = 1_000_000_000_000;
  check('qayta so‘rash: birinchi marta — darhol mumkin', lib.reaskDue([], t0));
  check('qayta so‘rash: 1 rad → 14 kundan oldin yo‘q, keyin bor', !lib.reaskDue([t0], t0 + 13 * D) && lib.reaskDue([t0], t0 + 14 * D));
  check('qayta so‘rash: 2 rad → 30 kun', !lib.reaskDue([t0, t0 + 14 * D], t0 + 40 * D) && lib.reaskDue([t0, t0 + 14 * D], t0 + 44 * D));
  check('qayta so‘rash: 3 rad → boshqa hech qachon', !lib.reaskDue([t0, t0 + D, t0 + 2 * D], t0 + 999 * D));
  check('Apple 4.5.4: OS ruxsati faqat "Ha" bosilganda (acceptConsent) so‘raladi', /export async function acceptConsent[\s\S]*?requestPermissions/.test(readFileSync(new URL('../src/lib/promoPush.js', import.meta.url), 'utf8'))
    && !/shouldAskConsent[\s\S]{0,600}requestPermissions/.test(readFileSync(new URL('../src/lib/promoPush.js', import.meta.url), 'utf8')));
  check('uch til kalitlari soni teng', Object.keys(translations.uz).length === Object.keys(translations.uzc).length && Object.keys(translations.uz).length === Object.keys(translations.ru).length);
} finally {
  await server.close();
}
console.log(failed ? `\n✗ ${failed} ta xato` : '\n✓ hammasi o‘tdi');
process.exit(failed ? 1 : 0);
