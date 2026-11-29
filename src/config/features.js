/*
 * Vaqtinçalik funksiya yoqgiçlari (kodni ŏzgartirmasdan, bitta joydan).
 *
 * CARD_PAYMENT_ENABLED — savatda "Karta orqali" tŏlov. false: tugma ŏçirilgan (bosilmaydi), mijozga
 * "vaqtinça ŏçirilgan, naqd tŏlañ" deb yozib turiladi. true: yoqilgan (2026-11 Click qayta yoqildi — pastdagi rŏyxat bŏyiça).
 */
export const CARD_PAYMENT_ENABLED = true;

/*
 * CARD_PROVIDERS_ALLOWED — savatda qaysi karta tŏlov tizimlari kŏrsatilishi. Server `GET /payments/status` sozlañan HAMMA
 * provayderni qaytaradi (click, paynet, payme); mijozga faqat şu rŏyxatdagilari chiqadi. Hozir FAQAT Click:
 * Paynet tŏlov summasi tuzatilmagan (server tz/paynet-som), Payme eskirgan. Boşqasini yoqiş: nomini şu rŏyxatga qŏshing.
 */
export const CARD_PROVIDERS_ALLOWED = ['click'];

/** Serverdan kelgan provayderlar rŏyxatidan faqat ruxsat etilganlarini qoldiradi (sof funksiya — tests/cardProviders.test.mjs). */
export function filterCardProviders(list, allowed = CARD_PROVIDERS_ALLOWED) {
  return Array.isArray(list) ? list.filter((p) => allowed.includes(String(p?.name || '').toLowerCase())) : [];
}
