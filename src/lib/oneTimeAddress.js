/*
 * ═══ BIR MARTALIK (HOZIRGI JOY) MANZIL ═══
 *
 * QAT'IY QOIDA: bir martalik GPS manzil va SAQLAÑAN manzillar bir-biriga ARALASHMASIN.
 *   • Bir martalik manzil faqat xotirada (store/oneTimeAddress.js, localStorage'ga YOZILMAYDI) va FAQAT joriy buyurtma uçun;
 *   • u `user.addresses` ga, serverdagi manzillar rŏyxatiga, `defaultAddressId` ga HEÇ QAÇON qŏşilmaydi
 *     (user store'niñ addAddress / setDefaultAddress / updateAddress funksiyalari uña umuman çaqirilmaydi);
 *   • buyurtma yaratilgaç tozalanadi — keyiñi buyurtmada avtomatik tanlanmaydi.
 * Server buyurtmada `address` matni + addressLat/addressLng ni saqlañan manzilsiz qabul qiladi (controllers/misc.js).
 *
 * Toza mantiq (React/DOM kerak emas) — tests/oneTimeAddress.test.mjs.
 */
import { hasValidCoords } from './addressCoords.js';

export const ONCE_ID = 'once-gps';
export const ONCE_TEXT_MIN = 3;
export const ONCE_TEXT_MAX = 250;

/** Manzil sifatida "41.31108, 69.24056" kŏrinişidagi koordinata matni (geokodlash işlamaganda) — bu foydali matn emas. */
export function looksLikeCoords(text) {
  return /^\s*-?\d{1,3}(\.\d+)?\s*[,;]\s*-?\d{1,3}(\.\d+)?\s*$/.test(String(text || ''));
}

/** Geokodlaş natijasidan textarea uçun boşlanğiç matn (koordinata matni bŏlsa — bŏş: mijoz ŏzi yozadi). */
export function prefillText(geo) {
  const full = String(geo?.full || '').trim();
  return full && !looksLikeCoords(full) ? full.slice(0, ONCE_TEXT_MAX) : '';
}

/** Bir martalik manzil obyekti. `title` kŏrsatişda tarjimadan olinadi (obyektga yozilmaydi). */
export function makeOneTimeAddress({ lat, lng, accuracy = null, text = '', manual = false }) {
  return {
    id: ONCE_ID,
    isOneTime: true,
    lat: Number(lat),
    lng: Number(lng),
    accuracy: Number.isFinite(accuracy) ? Math.round(accuracy) : null,
    manual: Boolean(manual),           // xaritadan qŏlda tanlañan (GPS emas)
    address: String(text || '').trim().slice(0, ONCE_TEXT_MAX),
  };
}

export const isOneTime = (a) => a?.isOneTime === true;

/** Tasdiqlaşga yaroqlimi: haqiqiy nuqta + manzil/mŏljal matni. */
export function isOneTimeReady(a) {
  return isOneTime(a) && hasValidCoords(a) && a.address.trim().length >= ONCE_TEXT_MIN;
}

/**
 * Buyurtmaga ketadigan manzil maydonlari: { label, note }.
 *   bir martalik — label: "<Hozirgi joyim> — <matn>", note: '' (mŏljal matnniñ içida);
 *   saqlañan    — label: "<sarlavha> — <manzil>", note: podyezd/qavat/xonadon/izoh (avvalgi xatti-harakat BIR XIL).
 */
export function orderAddressFields(address, { onceTitle = '' } = {}) {
  if (!address) return { label: '', note: '' };
  if (isOneTime(address)) return { label: `${onceTitle} — ${address.address}`, note: '' };
  return {
    label: `${address.title} — ${address.address}`,
    note: [
      address.entrance && `${address.entrance}-kirish`,
      address.floor && `${address.floor}-qavat`,
      address.flat && `xon. ${address.flat}`,
      address.note,
    ].filter(Boolean).join(', '),
  };
}
