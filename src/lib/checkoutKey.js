/*
 * ═══ checkoutKey — bir nechta restoran + karta to'lovi uchun takroriy so'rovdan himoya ═══
 *
 * Server (`OrderGroup` unique {userId, checkoutKey}) bir xil key bilan kelgan so'rovni YANGI guruh yaratmasdan
 * avvalgisini qaytaradi; key bir xil, savat boshqa bo'lsa 409 CHECKOUT_KEY_REUSED beradi.
 *
 * Shuning uchun klient:
 *   • bir xil savat (imzo) uchun key'ni QAYTA URINISHLAR davomida saqlaydi (sahifa yangilansa ham — localStorage);
 *   • savat/manzil/to'lov usuli o'zgarsa YANGI key beradi (aks holda server 409 qaytaradi);
 *   • buyurtma to'lovi yakunlangach yoki savat tozalanganda key o'chiriladi.
 *
 * Imzo server `cartFingerprint` bilan bir xil maydonlardan tuziladi (narx kirmaydi).
 * Storage ishlamasa (private rejim) — xotirada saqlanadi, ilova to'xtamaydi.
 */
const STORAGE_KEY = 'lokma_checkout_key_v1';
const TTL_MS = 24 * 60 * 60 * 1000;

let memory = null;

const store = () => {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; }
};

function read() {
  try { const raw = store()?.getItem(STORAGE_KEY); if (raw) return JSON.parse(raw); } catch { /* buzilgan yozuv */ }
  return memory;
}
function write(v) {
  memory = v;
  try {
    const s = store();
    if (!s) return;
    if (v) s.setItem(STORAGE_KEY, JSON.stringify(v)); else s.removeItem(STORAGE_KEY);
  } catch { /* storage to'la/yopiq */ }
}

/** Savat imzosi (server cartFingerprint bilan bir xil maydonlar; narx YO'Q). */
export function cartSignature({ groups = [], fulfillment, addressLat, addressLng, timingMode, scheduledFor, paymentMethod, notes = null }) {
  const orders = groups
    .map((g) => ({
      r: String(g.restaurant?._id || g.restaurant?.id || ''),
      // Restoranga izoh — faqat bo'sh bo'lmasa (izohsiz savatning imzosi avvalgidek qoladi)
      ...(notes?.[String(g.restaurant?._id || g.restaurant?.id || '')] ? { n: notes[String(g.restaurant?._id || g.restaurant?.id || '')] } : {}),
      i: (g.items || [])
        .map((it) => ({
          d: String(it.dish?._id || it.dish?.id || it.dish?.name || ''),
          q: Number(it.quantity) || 0,
          o: (it.selectedOptions || []).map((x) => String(x.name)).sort(),
        }))
        .sort((a, b) => (a.d + a.o.join()).localeCompare(b.d + b.o.join())),
    }))
    .sort((a, b) => a.r.localeCompare(b.r));
  return JSON.stringify({
    orders,
    f: fulfillment || 'delivery',
    lat: addressLat ?? null,
    lng: addressLng ?? null,
    t: timingMode || 'asap',
    s: scheduledFor || null,
    p: paymentMethod || '',
  });
}

function newKey() {
  try {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  } catch { /* eski brauzer */ }
  return `ck_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

/** Shu savat uchun key: imzo bir xil bo'lsa — avvalgisi, aks holda yangi. */
export function getCheckoutKey(sig) {
  const cur = read();
  if (cur && cur.sig === sig && Date.now() - cur.at < TTL_MS) return cur.key;
  const key = newKey();
  write({ sig, key, at: Date.now() });
  return key;
}

export function clearCheckoutKey() { write(null); }

/** Faqat testlar uchun */
export function _resetCheckoutKeyForTest() { memory = null; }
