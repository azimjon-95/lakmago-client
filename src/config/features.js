/*
 * Vaqtinchalik funksiya yoqgichlari (kodni o'zgartirmasdan, bitta joydan).
 *
 * CARD_PAYMENT_ENABLED — savatda "Karta orqali" to'lov. false: tugma o'chirilgan (bosilmaydi), mijozga
 * "vaqtincha o'chirilgan, naqd to'lang" deb yozib turiladi. true: yoqilgan (2026-11 Click qayta yoqildi — pastdagi ro'yxat bo'yicha).
 */
export const CARD_PAYMENT_ENABLED = true;

/*
 * CARD_PROVIDERS_ALLOWED — savatda qaysi karta to'lov tizimlari ko'rsatilishi. Server `GET /payments/status` sozlangan HAMMA
 * provayderni qaytaradi (click, paynet, payme); mijozga faqat shu ro'yxatdagilari chiqadi.
 * Paynet — mijoz Paynet ilovasida LokmaGo'ni tanlab, buyurtma raqamini kiritadi (havola yo'q, PaynetInstructionSheet).
 * Payme eskirgan. Boshqasini yoqish: nomini shu ro'yxatga qo'shing.
 */
// Paynet qayta yoqildi (2026-12-05). O'chirish: 'paynet'ni ro'yxatdan oling → to'lov oynasida "Tez orada" bo'ladi.
export const CARD_PROVIDERS_ALLOWED = ['click', 'paynet'];

/*
 * PAYME SINOVCHI BELGISI — Payme sandbox sinovi uchun. Faqat t.me/<bot>/<app>?startapp=paymetest orqali ochgan qurilmada Payme
 * ko'rinadi (qolgan mijozlarda «Tez orada»). O'chirish: ?startapp=paymeoff. Hech narsa serverga yozilmaydi.
 */
const PAYME_TESTER_KEY = 'lokma_payme_tester';
export function isPaymeTester() {
  try { return typeof localStorage !== 'undefined' && localStorage.getItem(PAYME_TESTER_KEY) === '1'; } catch { return false; }
}
export function setPaymeTester(on) {
  try { if (on) localStorage.setItem(PAYME_TESTER_KEY, '1'); else localStorage.removeItem(PAYME_TESTER_KEY); } catch { /* storage yo'q */ }
}
/** Hozir ruxsat etilgan provayderlar: sinovchida Payme oxirida qo'shiladi (Click birinchi qoladi). */
export function currentCardProviders() {
  return isPaymeTester() ? [...CARD_PROVIDERS_ALLOWED, 'payme'] : CARD_PROVIDERS_ALLOWED;
}

/** Serverdan kelgan provayderlar ro'yxatidan faqat ruxsat etilganlarini qoldiradi (sof funksiya — tests/cardProviders.test.mjs). */
export function filterCardProviders(list, allowed = currentCardProviders()) {
  if (!Array.isArray(list)) return [];
  const key = (p) => String(p?.name || '').toLowerCase();
  // Tartib — ruxsat ro'yxatidagidek (Click birinchi): buyurtma shu birinchi nom bilan yaratiladi,
  // bir nechta restoranli karta buyurtmasini server faqat 'click' bilan qabul qiladi.
  return list.filter((p) => allowed.includes(key(p))).sort((a, b) => allowed.indexOf(key(a)) - allowed.indexOf(key(b)));
}
