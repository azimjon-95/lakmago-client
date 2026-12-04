/*
 * Yagona to'lov oynasi — SOF mantiq (React'siz, tests/paymentPicker.test.mjs).
 *
 * Oynada har doim uchta tizim ko'rinadi (dizayn tartibi): Click, Payme, Paynet.
 * Har birining holati:
 *   'ready'   — havola/ko'rsatma serverdan olindi, tanlash mumkin
 *   'loading' — havola olinmoqda
 *   'soon'    — server bu tizimni ro'yxatda bermagan (ulanmagan) → "Tez orada", tanlab bo'lmaydi
 *   'group'   — Paynet bir nechta restoranli (guruh) buyurtmani qo'llamaydi (server 409 PAYNET_GROUP_UNSUPPORTED)
 *   'error'   — havolani olib bo'lmadi (tarmoq/server) → qayta urinish
 *
 * Havolalar oyna ochilishi bilan OLDINDAN olinadi: Click havolasi mijoz bosishi ICHIDA
 * ochilishi shart (iOS WKWebView `openLink`ni await'dan keyin jimgina bloklaydi —
 * CartPage.jsx → openPaymentUrl izohi). Havola olish serverda hech narsa yozmaydi.
 */

export const PAY_METHODS = ['click', 'payme', 'paynet'];

/**
 * @param {string[]} available  serverdan kelgan (va mijozda ruxsat etilgan) tizim nomlari
 * @param {Record<string, {state:'loading'|'ready'|'error', data?:any, code?:string, message?:string}>} links
 */
export function buildPayOptions(available, links) {
  const avail = new Set((Array.isArray(available) ? available : []).map((n) => String(n || '').toLowerCase()));
  return PAY_METHODS.map((name) => {
    if (!avail.has(name)) return { name, status: 'soon' };
    const l = links?.[name];
    if (!l || l.state === 'loading') return { name, status: 'loading' };
    if (l.state === 'error') {
      return { name, status: l.code === 'PAYNET_GROUP_UNSUPPORTED' ? 'group' : 'error', message: l.message || '' };
    }
    // Click — url bo'lishi shart; Paynet — ko'rsatma (instructions) bo'lishi shart
    const d = l.data || {};
    const usable = name === 'paynet' ? Boolean(d.instructions && d.orderId) : Boolean(d.url);
    return usable ? { name, status: 'ready', link: d } : { name, status: 'error', message: '' };
  });
}

/** Avtomatik tanlov: birinchi tayyor tizim (dizayn tartibida — Click birinchi). */
export function firstReady(options) {
  return options.find((o) => o.status === 'ready')?.name || null;
}

/** Hammasi tugadi (hech biri yuklanmayapti) va tanlash mumkin bo'lgani yo'q. */
export function nothingPayable(options) {
  return !options.some((o) => o.status === 'loading') && !options.some((o) => o.status === 'ready');
}

/** Ko'rsatiladigan summa: Paynet ko'rsatmasidagi SERVER summasi ustun (u to'lanadi), aks holda savatdagi. */
export function displayAmount(options, fallback) {
  const p = options.find((o) => o.name === 'paynet' && o.status === 'ready');
  const n = Number(p?.link?.amount);
  if (Number.isFinite(n) && n > 0) return n;
  const f = Number(fallback);
  return Number.isFinite(f) && f > 0 ? f : null;
}

/**
 * Paynet ilovasi havolasi: buyurtma raqami `i` parametri bilan uzatiladi (Paynet rasman tasdiqlagan format,
 * 2026-12-04: https://app.paynet.uz/?m=55385&i=ORDER_ID). Summa havolada UZATILMAYDI — Paynet uni serverimizning
 * GetInformation javobidan oladi. Faqat https://*.paynet.uz havolalarga qo'shiladi, boshqasi o'zgarishsiz qaytadi.
 */
export function paynetOpenUrl(url, orderId) {
  const id = String(orderId || '').trim();
  if (!url || !id) return url || '';
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' || !/(^|\.)paynet\.uz$/i.test(u.hostname)) return url;
    u.searchParams.set('i', id);
    return u.toString();
  } catch {
    return url;
  }
}
