/*
 * YANGILANISH OYNASI — 6 holat × 3 til render tekshiruvi (TZ 9-band): ixtiyoriy, tavsiya, majburiy, yuklanmoqda, tayyor, xato.
 * npm run test:app-update
 */
import { createServer } from 'vite';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } });
let failed = 0;
const check = (n, c, x = '') => { console.log((c ? '  ✓ ' : '  ✗ FAIL: ') + n + (c ? '' : ` ${x}`)); if (!c) failed += 1; };
try {
  const { UpdateCard } = await server.ssrLoadModule('/src/components/AppUpdate/UpdateCard.jsx');
  const { translations } = await server.ssrLoadModule('/src/i18n/translations.js');
  const mk = (lang) => (k, p) => (translations[lang][k] ?? k).replace(/\{(\w+)\}/g, (m, n) => (p && n in p ? p[n] : m));
  const policy = { platform: 'ios', latestVersion: '1.1.2', storeUrl: 'https://apps.apple.com/uz/app/x/id1', releaseNotes: [] };
  const noop = () => {};
  const cbs = { onAccept: noop, onLater: noop, onRestart: noop, onStore: noop, onCollapse: noop, onRetry: noop };
  const R = (o, lang = 'uz') => renderToStaticMarkup(React.createElement(UpdateCard, { kind: 'optional', phase: 'idle', policy, isIos: true, t: mk(lang), ...cbs, ...o }));
  const btns = (h) => (h.match(/<button[^>]*>.*?<\/button>/gs) || []).map((b) => b.replace(/<[^>]+>/g, '').trim() || (b.match(/aria-label="([^"]*)"/) || [])[1] || '');

  console.log('\n[A] Ixtiyoriy (iPhone)');
  let h = R({});
  check('sarlavha, versiya belgisi v1.1.2, 3 ta imkoniyat', /Yangi versiya mavjud/.test(h) && /v1\.1\.2/.test(h) && (h.match(/class="aup-feat"/g) || []).length === 3);
  check('matn: Lokma Go‘ning 1.1.2 versiyasi App Store’dan', /1\.1\.2 versiyasini App Store/.test(h));
  check('tugmalar: Yopish(X), Yangilash (App Store), Keyinroq', btns(h).join('|') === 'Yopish|Yangilash (App Store)|Keyinroq', btns(h).join('|'));
  check('dialog (alertdialog emas), aria-modal', /role="dialog"/.test(h) && /aria-modal="true"/.test(h));

  console.log('\n[B] Tavsiya / Android / izohlar');
  h = R({ kind: 'recommended', isIos: false, policy: { ...policy, platform: 'android', releaseNotes: ['Yangi Dine-in rejimi', 'Tezroq'] } });
  check('izohlar bo‘lsa 3 ikonka o‘rniga ro‘yxat', /aup-notes/.test(h) && !/aup-feats/.test(h) && /Yangi Dine-in rejimi/.test(h));
  check('Android do‘kon tugmasi: Yangilash (Google Play)', btns(h).includes('Yangilash (Google Play)'));
  h = R({ isIos: false, flexible: true });
  check('Android In-App imkoniyati bo‘lsa oddiy "Yangilash"', btns(h).includes('Yangilash'));
  h = R({ policy: { ...policy, latestVersion: '' } });
  check('versiya noma‘lum bo‘lsa — "v" belgisi va raqam yo‘q, matn buzilmaydi', !/aup-ver/.test(h) && /yangi versiyasini/.test(h) && !/\{v\}/.test(h));

  console.log('\n[C] Majburiy');
  h = R({ kind: 'mandatory' });
  check('"Keyinroq" YO‘Q; Yopish (X) va Yangilash bor (pastga tortib/X bilan shu safarga yopiladi)', btns(h).join('|') === 'Yopish|Yangilash (App Store)', btns(h).join('|'));
  check('alertdialog + sarlavha "Ilovani yangilash talab qilinadi"', /role="alertdialog"/.test(h) && /Ilovani yangilash talab qilinadi/.test(h));
  check('tortish uchun tutqich (aup-grab) bor', /aup-grab/.test(h));

  console.log('\n[D] Yuklanmoqda (Android flexible)');
  h = R({ isIos: false, phase: 'downloading', progress: 42 });
  check('foiz va progressbar (aria-valuenow=42)', /aria-valuenow="42"/.test(h) && /42% yuklandi/.test(h) && /width:42%/.test(h));
  check('"Yangilanmoqda…" + "Fonda davom ettirish" + X', /Yangilanmoqda…/.test(h) && btns(h).includes('Fonda davom ettirish') && btns(h).includes('Yopish'));
  h = R({ isIos: false, phase: 'downloading', progress: 42, kind: 'mandatory' });
  check('majburiyda yuklanayotganda faqat Yopish (X) — fonga yig‘iladi', btns(h).join('|') === 'Yopish', btns(h).join('|'));
  h = R({ isIos: false, phase: 'downloading', progress: 7, collapsed: true, modalVisible: false });
  check('yig‘ilganda pastki kichik chiziq (snack) 7%', /aup-snack/.test(h) && /7%/.test(h) && !/aup-card/.test(h));

  console.log('\n[E] Tayyor');
  h = R({ isIos: false, phase: 'ready' });
  check('"Yangilanish tayyor" + "Qayta ishga tushirish"; X yopsa pastda "Qayta ishga tushirish" chizig‘i qoladi', /Yangilanish tayyor/.test(h) && btns(h).join('|') === 'Yopish|Qayta ishga tushirish', btns(h).join('|'));
  h = R({ isIos: false, phase: 'ready', modalVisible: false });
  check('boshqa sahifada (savat) — modal emas, pastki snack', /aup-snack/.test(h) && !/aup-card/.test(h) && /Qayta ishga tushirish/.test(h));

  console.log('\n[F] Xato');
  h = R({ isIos: false, phase: 'failed', failCode: 'NETWORK' });
  check('"Yangilash amalga oshmadi", internet sababi, Qayta urinish + Do‘konga o‘tish', /Yangilash amalga oshmadi/.test(h) && /Internet aloqasi uzildi/.test(h) && btns(h).includes('Qayta urinish') && btns(h).includes('Do‘konga o‘tish'));
  h = R({ isIos: false, phase: 'failed', failCode: 'NO_SPACE' });
  check('joy yetmasa — tegishli xabar', /Telefonda joy yetarli emas/.test(h));
  h = R({ isIos: false, phase: 'failed', failCode: 'X', kind: 'mandatory' });
  check('majburiy xatoda X, qayta urinish va do‘kon bor', btns(h).includes('Yopish') && btns(h).includes('Qayta urinish') && btns(h).includes('Do‘konga o‘tish'));

  console.log('\n[G] Uch til');
  for (const lang of ['uz', 'uzc', 'ru']) {
    const kinds = [['optional', 'idle'], ['mandatory', 'idle'], ['optional', 'downloading'], ['optional', 'ready'], ['optional', 'failed']];
    const ok = kinds.every(([kind, phase]) => { const x = R({ kind, phase, isIos: false, progress: 10 }, lang); return !/updateOpt|updateMand|updateDown|updateReady|updateFail|updateRetry|updateBtn|updateProgress|undefined|\{[a-z]+\}/.test(x); });
    check(`${lang}: tarjimasiz kalit yoki {param} qolmagan`, ok);
  }
  check('ru: sarlavha', /Доступна новая версия/.test(R({}, 'ru')) && /Обновить \(App Store\)/.test(R({}, 'ru')));
  check('uzc: sarlavha', /Янги версия мавжуд/.test(R({}, 'uzc')));
} finally { await server.close(); }
console.log(failed ? `\n${failed} ta xato` : '\nHammasi o‘tdi');
process.exit(failed ? 1 : 0);
