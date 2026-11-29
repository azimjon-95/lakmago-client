/*
 * ═══ KUTILAYOTGAN TŎLOV — localStorage'da saqlanadi ═══
 *
 * Mijoz karta bilan tŏlaşni boşlaganda (Click sahifasiga
 * ŏtkazilganda), buyurtma serverda 'awaiting_payment' bilan
 * yaratiladi va PUL HALI YECHILMAGAN. Şu payt savatni tozalab
 * yuborsak, mijoz tŏlovni bekor qilsa yoki uzilib qolsa —
 * taomlarini butunlay yŏqotadi.
 *
 * Şuniñ uçun bu holat localStorage'da saqlanadi (React
 * state emas — Telegram `openLink` çaqirilganda WebApp fon
 * rejimiga ŏtişi yoki qayta yuklanişi mumkin, oddiy state
 * yŏqolib ketardi). Mijoz ilovaga qaytganda CartPage şu
 * yozuvni ŏqib, serverdan haqiqiy holatni sŏraydi.
 */

const KEY = 'lokma_pending_payment';

/*
 * Muddat — 6 SOAT (ilgari 30 daqiqa edi).
 *
 * NIMA UÇUN UZAYTIRILDI: 30 daqiqa juda qisqa edi. Mijoz Click
 * sahifasini oçiq qoldirib, yarim soatdan keyin tŏlasa, yozuv
 * allaqaçon ŏçib ketgan bŏlardi. Natijada pul yeçilgan,
 * buyurtma restoraña çiqqan, LEKIN ilova buni bilmay savatni
 * tŏla qoldirardi — mijoz "buyurtmam ketmadi" deb ŏylab IKKINÇI
 * MARTA buyurtma berişi va IKKI MARTA TŎLAŞI mumkin edi.
 */
const MAX_AGE_MS = 6 * 60 * 60 * 1000;

/*
 * Karta tŏlovi boşlañanda chaqiriladi.
 *
 * RŎYXAT SIFATIDA saqlanadi (ilgari bitta yozuv edi). Sabab:
 * mijoz tŏlovni boşlab, tŏlamasdan qaytib, YANA boşlasa,
 * eski orderId ustidan yozilib ketardi va birinçi buyurtma
 * "osilib" qolardi — agar mijoz keyin ŏşa birinçi havola
 * orqali tŏlasa, ilova buni umuman sezmasdi.
 *
 * @param {string} orderId
 * @param {string} [provider] - 'click' | 'paynet' ... Qayta urinişda
 *   AYNAN ŞU provayder ishlatiladi. Ilgari bu saqlanmasdi va qayta
 *   uriniş mijozniñ oxirgi tanlovini yuborardi — u "Naqd" ga
 *   ŏtgan bŏlsa, server 400 qaytarardi.
 */
export function savePendingPayment(orderId, provider) {
  try {
    const list = readAll().filter((p) => p.orderId !== orderId);
    list.push({ orderId, provider: provider || null, ts: Date.now() });
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch { /* localStorage ŏçirilgan bŏlişi mumkin — sessiya davomida yŏqoladi, zarari kam */ }
}

/** Barça yaroqli yozuvlar, eskirganlari çiqarib taşlañan holda. */
function readAll() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const data = JSON.parse(raw);
    // Eski format (bitta obyekt) bilan moslik — yañilanişdan
    // keyin ham mijozniñ kutilayotgan tŏlovi yŏqolmasin
    const list = Array.isArray(data) ? data : [data];
    return list.filter((p) => p?.orderId && Date.now() - (p.ts || 0) <= MAX_AGE_MS);
  } catch {
    return [];
  }
}

/** Tekşirilişi kerak bŏlgan barça kutilayotgan tŏlovlar. */
export function getPendingPayments() {
  const list = readAll();
  try {
    if (list.length) localStorage.setItem(KEY, JSON.stringify(list));
    else localStorage.removeItem(KEY);
  } catch { /* e'tiborsiz */ }
  return list;
}

/** Bitta yozuvni ŏçiriş — u tekşirilib, yakunlangach. */
export function clearPendingPayment(orderId) {
  try {
    if (!orderId) { localStorage.removeItem(KEY); return; }
    const list = readAll().filter((p) => p.orderId !== orderId);
    if (list.length) localStorage.setItem(KEY, JSON.stringify(list));
    else localStorage.removeItem(KEY);
  } catch { /* e'tiborsiz */ }
}
