/*
 * TAOM TAKLIFLARI PUSH'I (ilova tomoni, 2026-11-26)
 *  [1] Rozilik: ilova ichidagi oyna yo'q — tizimning o'z oynasi ilova ochilganda avtomatik chiqadi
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
  const { PushToggle } = await server.ssrLoadModule('/src/components/PromoPush/PushToggle.jsx');
  const lib = await server.ssrLoadModule('/src/lib/promoPush.js');
  const wrap = (el) => renderToString(React.createElement(I18nProvider, null, el));

  console.log('\n[1] Rozilik: ilova ichidagi oyna yo‘q, tizim oynasi o‘zi chiqadi (2026-12-24)');
  const pp = src('src/components/PromoPush/PromoPush.jsx');
  check('PushConsentSheet olib tashlangan', !pp.includes('PushConsentSheet') && !pp.includes('pp-sheet') && !/pushAsk|pushPreview/.test(pp));
  check('ilova ochilganda tizim oynasi o‘zi so‘raladi (shouldAutoAskOs → acceptConsent)', /shouldAutoAskOs\(\)/.test(pp) && /acceptConsent\(\);/.test(pp));
  check('vebda profil tugmasi chizilmaydi', wrap(React.createElement(PushToggle)) === '');

  console.log('\n[2] Bildirishnoma url xavfsizligi');
  check('taom va restoran yo‘li qabul qilinadi', lib.safePushUrl('/food/6a5ff4869a705be4489f06b6') && lib.safePushUrl('/restaurant/6a5ff4869a705be4489f06b6'));
  for (const bad of ['https://evil.uz', '//evil.uz/food/1', '/cart', '/food/../admin', 'javascript:alert(1)', '/food/', null, 42]) {
    check(`rad etiladi: ${String(bad)}`, lib.safePushUrl(bad) === null);
  }
  check('vebda tizim oynasi so‘ralmaydi', (await lib.shouldAutoAskOs()) === false);
  check('vebda yoqish — o‘chiq qoladi', (await lib.setOptIn(true)) === 'off');

  mem.delete('lokma_push_optin_v1'); mem.delete('lokma_push_asked_v1');
  check('ruxsat yo‘q — obunaga yozilmaydi', lib.adoptGrantedPermission('prompt') === false && lib.adoptGrantedPermission('denied') === false && !mem.has('lokma_push_optin_v1'));
  check('ruxsat bor, tanlov yo‘q — obunaga yoziladi', lib.adoptGrantedPermission('granted') === true && lib.isSubscribed('granted') === true && mem.get('lokma_push_asked_v1') === '1');
  mem.set('lokma_push_optin_v1', '0');
  check('mijoz o‘chirgan — ruxsat bo‘lsa ham qayta yoqilmaydi', lib.adoptGrantedPermission('granted') === false && mem.get('lokma_push_optin_v1') === '0');
  mem.delete('lokma_push_optin_v1'); mem.delete('lokma_push_asked_v1');
  check('pushBoot: obuna token ro‘yxatidan OLDIN', /adoptGrantedPermission\(perm\);[\s\S]*?await P\.register\(\);/.test(src('src/lib/promoPush.js')));

  console.log('\n[3] Ulanish');
  const main = src('src/main.jsx');
  check('pushBoot() render’dan OLDIN (sovuq ochilishda bosilgan bildirishnoma yo‘qolmaydi)', main.indexOf('pushBoot();') > 0 && main.indexOf('pushBoot();') < main.indexOf('createRoot('));
  const app = src('src/App.jsx');
  check('App: <PromoPush /> splash’dan keyin', /\{!showSplash && <PromoPush \/>\}/.test(app));
  check('Profil: <PushToggle />', src('src/pages/Profile/ProfilePage.jsx').includes('<PushToggle />'));
  const libSrc = src('src/lib/promoPush.js');
  // OS ruxsati faqat acceptConsent (ochilishda avtomatik + Profil tugmasi) va acceptOrderAlerts (kuzatuv sahifasi) ichida
  check('OS ruxsati faqat acceptConsent / acceptOrderAlerts ichida, boshqa joyda yo‘q', (libSrc.match(/requestPermissions\(/g) || []).length === 2 && /export async function acceptConsent/.test(libSrc) && /export async function acceptOrderAlerts[\s\S]*?requestPermissions/.test(libSrc));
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
  const lsrc = src('src/lib/promoPush.js');
  check('avtomatik so‘rash: bir marta, ilova, mijoz oldin o‘chirmagan bo‘lsa', /export async function shouldAutoAskOs[\s\S]*?read\(ASKED_KEY\)[\s\S]*?OPTIN_KEY\) === '0'[\s\S]*?prompt/.test(lsrc));
  check('eski rozilik oynasi / qayta so‘rash mantig‘i olib tashlangan', !/shouldAskConsent|declineConsent|reaskDue|DECLINES_KEY/.test(lsrc));
  check('uch til kalitlari soni teng', Object.keys(translations.uz).length === Object.keys(translations.uzc).length && Object.keys(translations.uz).length === Object.keys(translations.ru).length);
} finally {
  await server.close();
}
console.log(failed ? `\n✗ ${failed} ta xato` : '\n✓ hammasi o‘tdi');
process.exit(failed ? 1 : 0);
