/*
 * MARKAZIY VERSIYA NAZORATI (mijoz): javob validatsiyasi, qaror jadvali, kesh, "kutilmoqda" tasdig'i, analitika navbati.
 * Brauzerdagi to'liq tekshiruv (oyna holatlari) — tests/appUpdate.render.mjs.   npm run test:version-policy
 */
import { createServer } from 'vite';
import { readFileSync } from 'node:fs';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } });
let failed = 0;
const check = (n, c, x = '') => { console.log((c ? '  ✓ ' : '  ✗ FAIL: ') + n + (c ? '' : ` ${x}`)); if (!c) failed += 1; };
const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
try {
  const V = await server.ssrLoadModule('/src/lib/versionPolicy.js');
  const raw = (o = {}) => ({ success: true, data: { platform: 'ios', latestVersion: '1.1.2', latestBuild: 112, minimumVersion: '1.0.5', storeUrl: 'https://apps.apple.com/uz/app/x/id6824279044', updateType: 'optional', releaseNotes: ['A', 'B'], forceUpdate: false, updateAvailable: true, checkEnabled: true, ...o } });

  console.log('\n[1] normalizePolicy — server javobiga ishonmaslik');
  let p = V.normalizePolicy(raw());
  check('to‘g‘ri javob qabul qilinadi', p && p.latestVersion === '1.1.2' && p.updateAvailable && p.releaseNotes.length === 2);
  check('data o‘rami bo‘lmasa ham ishlaydi', V.normalizePolicy(raw().data)?.platform === 'ios');
  check('null / string / platformasiz → null', V.normalizePolicy(null) === null && V.normalizePolicy('x') === null && V.normalizePolicy({ data: { latestVersion: '1' } }) === null);
  check('do‘kon havolasi whitelist: begona domen bo‘shatiladi', V.normalizePolicy(raw({ storeUrl: 'https://evil.example/app' })).storeUrl === '');
  check('http (https emas) rad', V.normalizePolicy(raw({ storeUrl: 'http://apps.apple.com/x' })).storeUrl === '');
  check('javascript: rad', V.normalizePolicy(raw({ storeUrl: 'javascript:alert(1)' })).storeUrl === '');
  check('Google Play havolasi qabul', V.normalizePolicy(raw({ platform: 'android', storeUrl: 'https://play.google.com/store/apps/details?id=lokma.uz' })).storeUrl.startsWith('https://play.google.com/'));
  check('noma‘lum updateType → optional', V.normalizePolicy(raw({ updateType: 'hack' })).updateType === 'optional');
  check('forceUpdate faqat true bo‘lsa', V.normalizePolicy(raw({ forceUpdate: 'true' })).forceUpdate === false && V.normalizePolicy(raw({ forceUpdate: 1 })).forceUpdate === false);
  check('notes: ≤6, satr ≤120, faqat matn', V.normalizePolicy(raw({ releaseNotes: ['1', '2', '3', '4', '5', '6', '7', 5, 'x'.repeat(500)] })).releaseNotes.length <= 6 && V.normalizePolicy(raw({ releaseNotes: ['x'.repeat(500)] })).releaseNotes[0].length === 120);
  check('checkEnabled=false saqlanadi', V.normalizePolicy(raw({ checkEnabled: false })).checkEnabled === false);

  console.log('\n[2] decidePolicy — qaror jadvali');
  const P = (o) => V.normalizePolicy(raw(o));
  const dec = (o, extra = {}) => V.decidePolicy({ policy: P(o), current: '1.1.0', ...extra });
  check('ixtiyoriy yangilanish → optional', dec({}).kind === 'optional');
  check('tavsiya → recommended', dec({ updateType: 'recommended' }).kind === 'recommended');
  check('forceUpdate → mandatory', dec({ forceUpdate: true, updateType: 'mandatory' }, { current: '1.0.0' }).kind === 'mandatory');
  check('yangilanish yo‘q → none', dec({ updateAvailable: false }).kind === 'none');
  check('tekshiruv o‘chiq → none (hatto force bo‘lsa ham)', dec({ checkEnabled: false, forceUpdate: true }).kind === 'none');
  check('siyosat yo‘q → none', V.decidePolicy({ policy: null }).kind === 'none');
  check('mos versiya (1.1.2 = 1.1.2) → none (modal chiqmaydi)', dec({}, { current: '1.1.2' }).kind === 'none');
  check('1.10.0 > 1.9.0 (raqam bo‘yicha)', dec({ latestVersion: '1.9.0' }, { current: '1.10.0' }).kind === 'none');
  check('keshdagi majburiy qaror: ilova yangilangach (>= minimum) bloklamaydi', dec({ forceUpdate: true, minimumVersion: '1.0.5' }, { current: '1.1.0' }).kind === 'none');
  check('majburiy: hali minimaldan past → bloklaydi', dec({ forceUpdate: true, minimumVersion: '1.0.5' }, { current: '1.0.4' }).kind === 'mandatory');
  const now = 1_000_000;
  check('"Keyinroq" bosilgan → N kun jim (ixtiyoriy)', dec({}, { snooze: { version: '1.1.2', until: now + 5000 }, now }).kind === 'none');
  check('snooze muddati o‘tgach yana chiqadi', dec({}, { snooze: { version: '1.1.2', until: now - 1 }, now }).kind === 'optional');
  check('boshqa versiya uchun snooze amal qilmaydi', dec({}, { snooze: { version: '1.1.1', until: now + 5000 }, now }).kind === 'optional');
  check('MAJBURIY yangilanishga snooze ta’sir qilmaydi', dec({ forceUpdate: true }, { snooze: { version: '1.1.2', until: now + 5000 }, now, current: '1.0.0' }).kind === 'mandatory');
  check('eslatma oralig‘i: ixtiyoriy 3 kun, tavsiya 1 kun', V.snoozeDaysFor('optional') === 3 && V.snoozeDaysFor('recommended') === 1);

  console.log('\n[3] policyFromLegacy (eski server zaxirasi)');
  check('none/flexible → null', V.policyFromLegacy('ios', { action: 'none' }) === null && V.policyFromLegacy('android', { action: 'flexible' }) === null);
  const lf = V.policyFromLegacy('ios', { action: 'force', storeUrl: 'https://apps.apple.com/uz/app/x/id1234567' });
  check('force → mandatory', lf.forceUpdate && lf.updateType === 'mandatory' && V.decidePolicy({ policy: lf, current: '1.0.0' }).kind === 'mandatory');
  check('prompt → optional; begona havola tozalanadi', V.policyFromLegacy('ios', { action: 'prompt', storeUrl: 'https://x.io/a' }).storeUrl === '' && V.policyFromLegacy('ios', { action: 'prompt' }).updateType === 'optional');

  console.log('\n[4] Kesh va "kutilmoqda" tasdig‘i');
  V.writePolicyCache(P({}), '1.1.0', 1000);
  check('kesh: shu versiya uchun yaroqli va yangi', V.readPolicyCache('1.1.0', 1000 + 60_000)?.fresh === true);
  check('kesh 30 daqiqadan keyin eski (fresh=false), lekin o‘qiladi (oflayn zaxira)', V.readPolicyCache('1.1.0', 1000 + V.POLICY_TTL_MS + 1)?.fresh === false);
  check('boshqa o‘rnatilgan versiya uchun kesh yaroqsiz', V.readPolicyCache('1.2.0', 2000) === null);
  mem.set(V.POLICY_KEY, '{buzuq'); check('buzuq kesh → null (ilova ishlayveradi)', V.readPolicyCache('1.1.0') === null);
  V.clearPolicyCache();
  V.markPending({ from: '1.1.0', target: '1.1.2', type: 'optional' }, 5000);
  check('pending: hali yangilanmagan → null', V.checkPending('1.1.0', 6000) === null);
  check('pending: target versiyaga chiqdi → verified', V.checkPending('1.1.2', 6000)?.status === 'verified');
  check('pending: undan yangi versiya ham verified', V.checkPending('1.2.0', 6000)?.status === 'verified');
  check('pending: 30 kundan keyin stale', V.checkPending('1.1.0', 5000 + 31 * 86_400_000)?.status === 'stale');
  V.clearPending(); check('pending tozalanadi', V.checkPending('1.1.2') === null);

  console.log('\n[5] errorCodeOf');
  const ec = V.errorCodeOf;
  check('bekor qilindi', ec({ code: 'RESULT_CANCELED' }) === 'CANCELLED' && ec(new Error('User cancelled')) === 'CANCELLED');
  check('tarmoq', ec(new Error('Network request failed')) === 'NETWORK');
  check('joy yetmaydi', ec({ message: 'INSUFFICIENT_STORAGE' }) === 'NO_SPACE');
  check('mavjud emas', ec({ code: 'UPDATE_NOT_AVAILABLE' }) === 'NOT_AVAILABLE');
  check('noma‘lum / bo‘sh → UNKNOWN, uzunlik cheklangan', ec(null) === 'UNKNOWN' && ec('x'.repeat(200)).length <= 40);

  console.log('\n[6] Analitika navbati (12 ta voqea)');
  const sent = []; const timers = []; const setT = (fn) => { timers.push(fn); return timers.length; };
  const tr = V.createEventTracker(async (b) => { sent.push(b); }, { setT, max: 3 });
  check('12 ta voqea ro‘yxati to‘liq', V.UPDATE_EVENTS.length === 12 && V.UPDATE_EVENTS.includes('app_update_verified') && V.UPDATE_EVENTS.includes('app_version_check_started'));
  check('noma‘lum voqea rad etiladi', tr.track('hack') === false && tr.size === 0);
  for (let i = 0; i < 5; i += 1) tr.track('app_update_prompt_shown', { platform: 'ios', currentVersion: '1.1.0', targetVersion: '1.1.2', updateType: 'optional' });
  check('voqealar yig‘iladi, darrov yuborilmaydi', tr.size === 5 && sent.length === 0 && timers.length === 1);
  await tr.flush();
  check('bitta so‘rovda ko‘pi bilan max (3), qolgani keyingi flush’ga', sent.length === 1 && sent[0].length === 3 && tr.size === 2);
  await tr.flush();
  check('qolgani ham ketadi', sent.length === 2 && tr.size === 0);
  check('maydonlar: event, platform, currentVersion, targetVersion, updateType, errorCode', ['event', 'platform', 'currentVersion', 'targetVersion', 'updateType', 'errorCode'].every((k) => k in sent[0][0]));
  const bad = V.createEventTracker(async () => { throw new Error('offline'); }, { setT });
  bad.track('app_update_failed', { errorCode: 'NETWORK' });
  let threw = false; try { await bad.flush(); } catch { threw = true; }
  check('yuborish xatosi ilovani to‘xtatmaydi', !threw);

  console.log('\n[7] Ulanish / xavfsizlik (kod tekshiruvi)');
  const c = src('src/components/AppUpdate/AppUpdate.jsx') + src('src/components/AppUpdate/UpdateCard.jsx');
  check('markaziy API ulangan, sarlavhalar yuboriladi', /getVersionPolicy/.test(c) && /X-Platform/.test(c) && /X-Build-Number/.test(c) && /X-App-Version/.test(c));
  check('eski server (404) zaxirasi saqlangan', /status === 404/.test(c) && /policyFromLegacy/.test(c));
  check('kesh ishlatiladi, internet qaytganda qayta tekshiriladi', /readPolicyCache/.test(c) && /addEventListener\('online'/.test(c));
  check('bir vaqtda bitta jarayon (working) va bitta tekshiruv (busy)', /working\.current/.test(c) && /busy\.current/.test(c));
  check('majburiy: "Keyinroq" tugmasi yo‘q, ixtiyoriy: bor; yopish (tortish/X) hammasiga', /secondary = mandatory \? null/.test(c) && /useSheetDrag\(close\)/.test(c));
  check('Android: majburiy → immediate, ixtiyoriy → flexible, bo‘lmasa do‘kon', /immediateUpdate\(\)/.test(c) && /flexibleUpdate\(/.test(c) && /await goStore\(\)/.test(c));
  check('iPhone: App Store ochiladi (yashirin o‘rnatish yo‘q)', /if \(isIos\)/.test(c) && /openStore\(policy\?\.storeUrl\)/.test(c));
  check('xato: qayta urinish + do‘konga o‘tish', /updateRetry/.test(c) && /updateOpenStore/.test(c));
  check('versiya qayta tasdiqlanadi (app_update_verified)', /checkPending/.test(c) && /app_update_verified/.test(c));
  check('jim OTA yangilanish saqlangan', /checkLiveUpdate/.test(c) && /applyIfIdle/.test(c));
  check('ixtiyoriy oyna faqat tinch sahifalarda, majburiy — hamma joyda', /mandatory \|\| onHome/.test(c) && /isCalmPath\(location\.pathname\)/.test(c));
  const css = src('src/components/AppUpdate/AppUpdate.css');
  check('Fade + Scale + Blur animatsiyasi va reduce-motion', /aup-pop/.test(css) && /scale\(0\.92\)/.test(css) && /blur\(10px\)/.test(css) && /prefers-reduced-motion/.test(css));
  check('to‘lov kodiga tegilmagan', !/pendingPayment/.test(c) && !/pendingPayment/.test(src('src/lib/versionPolicy.js')));

  console.log('\n[J] Jonli kuzatuv (2026-12): do‘kon + nonce + tinch sahifalar');
  const pol = (o = {}) => V.normalizePolicy(raw({ updateAvailable: false, latestVersion: '', ...o }));
  let m = V.mergeStorePolicy({ policy: pol(), store: { available: true, version: '1.1.4' }, current: '1.1.3', platform: 'ios' });
  check('server bilmasa ham App Store "yangisi bor" — oyna', m.updateAvailable && m.latestVersion === '1.1.4' && m.fromStore);
  m = V.mergeStorePolicy({ policy: pol(), store: { available: true, version: '1.1.3' }, current: '1.1.3', platform: 'ios' });
  check('iOS: do‘kondagi versiya teng (Apple CDN eski) — oyna yo‘q', !m?.updateAvailable);
  m = V.mergeStorePolicy({ policy: pol(), store: { available: true }, current: '1.1.0', platform: 'android' });
  check('Android: Google Play "yangisi bor" (versiya nomisiz) — oyna', m.updateAvailable && m.latestVersion === '');
  m = V.mergeStorePolicy({ policy: pol({ checkEnabled: false }), store: { available: true, version: '9.0.0' }, current: '1.0.0', platform: 'ios' });
  check('admin tekshiruvni o‘chirgan — do‘kon ham chiqarmaydi', !m.updateAvailable);
  m = V.mergeStorePolicy({ policy: pol({ updateAvailable: true, latestVersion: '1.2.0', updateType: 'recommended' }), store: { available: true, version: '1.1.9' }, current: '1.0.0', platform: 'ios' });
  check('server bilsa — server qarori ustun', m.latestVersion === '1.2.0' && m.updateType === 'recommended' && !m.fromStore);
  check('do‘kondan kelgan oyna HECH QACHON majburiy emas', V.mergeStorePolicy({ policy: pol({ updateType: 'mandatory' }), store: { available: true, version: '2.0.0' }, current: '1.0.0', platform: 'ios' }).updateType === 'optional');

  const pn = V.normalizePolicy(raw({ promptNonce: 3, remindDays: 5 }));
  check('nonce va eslatish oralig‘i o‘qiladi', pn.promptNonce === 3 && pn.remindDays === 5 && V.snoozeDaysFor('optional', pn) === 5 && V.snoozeDaysFor('optional', null) === 3);
  const snz = { version: V.snoozeKeyOf(pn), until: 10_000 };
  check('"Keyinroq" — shu versiya va nonce uchun jim', V.decidePolicy({ policy: pn, snooze: snz, now: 5000, current: '1.1.0' }).kind === 'none');
  const pn2 = { ...pn, promptNonce: 4 };
  check('admin "Qayta ko‘rsatish" (nonce o‘zgardi) — "Keyinroq" bosganga ham chiqadi', V.decidePolicy({ policy: pn2, snooze: snz, now: 5000, current: '1.1.0' }).kind === 'optional');
  check('eski "Keyinroq" (nonce siz) hurmat qilinadi', V.decidePolicy({ policy: { ...pn, promptNonce: 0 }, snooze: { version: '1.1.2', until: 10_000 }, now: 5000, current: '1.1.0' }).kind === 'none');
  check('tinch sahifalar: bosh, market, buyurtmalar; savat/taom — yo‘q', V.isCalmPath('/') && V.isCalmPath('/market') && V.isCalmPath('/orders') && !V.isCalmPath('/cart') && !V.isCalmPath('/food/abc'));
  check('AppUpdate: do‘kon birlashtiriladi, push bosilsa darhol, OTA bosib qo‘ymaydi',
    /mergeStorePolicy\(/.test(c) && /UPDATE_PUSH_EVENT/.test(c) && /ignoreSnooze: true/.test(c) && !/if \(live === 'ready'\) return;/.test(c));
  check('iOS ham do‘kondan tekshiradi (oldin faqat Android)', !/platform === 'android'\s*\?\s*Promise\.race\(\[storeInfo/.test(c));
  const pp = src('src/lib/promoPush.js');
  check('bildirishnoma type=update → oyna hodisasi', /d\.type === 'update'/.test(pp) && /UPDATE_PUSH_EVENT/.test(pp));

  console.log('\n[X] 2026-12-15: oyna yopilishi, do‘kon ochish, yangilagach bezovta qilmaslik');
  mem.clear();
  check('birinchi ochilish — yangilangan emas', V.noteInstalledVersion('1.1.4') === false);
  check('bir xil versiya — yangilangan emas', V.noteInstalledVersion('1.1.4') === false);
  localStorage.setItem('lokma_update_snooze_v1', '{"x":1}'); V.markPending({ from: '1.1.4', target: '1.1.9', type: 'optional' });
  check('versiya oshdi (mijoz yangiladi) → true', V.noteInstalledVersion('1.1.5') === true);
  check('…eski "Keyinroq" va kutilayotgan yozuv tozalandi', localStorage.getItem('lokma_update_snooze_v1') === null && V.readPending() === null);
  check('versiya pasaysa (rollback) — yangilangan emas', V.noteInstalledVersion('1.1.3') === false);
  const polX = V.normalizePolicy(raw({ latestVersion: '1.1.5' }));
  check('o‘rnatilgan versiya = e‘londagi → oyna YO‘Q (keyingi versiyagacha)', V.decidePolicy({ policy: polX, current: '1.1.5' }).kind === 'none');
  check('yangi versiya chiqsa (1.1.6) → yana chiqadi', V.decidePolicy({ policy: V.normalizePolicy(raw({ latestVersion: '1.1.6' })), current: '1.1.5' }).kind === 'optional');
  const au = src('src/lib/appUpdate.js');
  check('openStore: havolada id bo‘lmasa Apple’dan so‘raydi va Browser/location zaxirasi bor', /lookupAppleId\(\)/.test(au) && /Browser\.open/.test(au) && /window\.location\.href/.test(au));
  const ac = src('src/components/AppUpdate/AppUpdate.jsx');
  check('yopilgan oyna ilovaga qaytganda qayta chiqadi (resume → setHidden(false))', /setHidden\(false\);\s*\/\/ yopib qo/.test(ac));
  check('tortib yopish snooze yozmaydi (faqat hidden)', /const dismiss = useCallback\(\(\) => setHidden\(true\), \[\]\)/.test(ac));
  check('animatsiya fill-mode backwards (tugagach filter/transform qolmaydi)', /aup-pop[^;]*backwards/.test(src('src/components/AppUpdate/AppUpdate.css')));

  const tr3 = (await server.ssrLoadModule('/src/i18n/translations.js')).translations;
  const keys = (l) => Object.keys(tr3[l]).length;
  check('i18n: uz / uzc / ru kalitlar soni teng', keys('uz') === keys('uzc') && keys('uz') === keys('ru'), `${keys('uz')}/${keys('uzc')}/${keys('ru')}`);
  const need = ['updateOptTitle', 'updateOptText', 'updateMandTitle', 'updateDownTitle', 'updateReadyTitle', 'updateFailTitle', 'updateRetry', 'updateOpenStore', 'updateProgress', 'updateBtnIos'];
  check('yangi kalitlar uch tilda ham bor', need.every((k) => ['uz', 'uzc', 'ru'].every((l) => tr3[l][k])));
} finally { await server.close(); }
console.log(failed ? `\n${failed} ta xato` : '\nHammasi o‘tdi');
process.exit(failed ? 1 : 0);
