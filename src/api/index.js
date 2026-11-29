// LokmaGo API mijozi — faqat real backend (Express + MongoDB).
// Mock/demo rejim yŏq: barça ma'lumot serverdan keladi.

import { withCatalogDistrict } from '@/lib/catalogDistrict';
import { clientHeaders, clientReady } from '@/lib/clientInfo';
import { useRestrictions } from '@/store/restrictions';
import { resilientFetch } from '@/lib/resilientFetch';

export const API_BASE = import.meta.env.VITE_API_URL ?? '/api';

/*
 * ===== AUTH TOKENLARI =====
 *
 * accessToken — qisqa muddatli (server: 1 soat), HAR SŎROVDA
 * Authorization header'da yuboriladi. sessionStorage'da (sahifa
 * yañilañanda saqlanadi, tab/brauzer yopilganda yŏqoladi —
 * ESKI xatti-harakat, ŏzgartirilmadi).
 *
 * refreshToken — uzoq muddatli (server: 30 kun), FAQAT accessToken
 * muddati tugaganda (401 kelganda) ishlatiladi. localStorage'da —
 * accessToken'dan farqli, çunki uniñ butun maqsadi FOYDALANUVÇINI
 * TAB/BRAUZER YOPILGANDAN KEYIN HAM ESLAB QOLIŞ (sessionStorage'ga
 * qŏysak, refresh token'niñ uzoq-muddatliligi ma'nosiz qolardi).
 */
const TOKEN_KEY = 'lokmago_token';
const REFRESH_TOKEN_KEY = 'lokmago_refresh_token';

let authToken = (typeof sessionStorage !== 'undefined')
  ? sessionStorage.getItem(TOKEN_KEY)
  : null;
let refreshTokenValue = (typeof localStorage !== 'undefined')
  ? localStorage.getItem(REFRESH_TOKEN_KEY)
  : null;

export function setAuthToken(token) {
  authToken = token || null;
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch { /* sessionStorage bloklañan bŏlişi mumkin */ }
}

export function getAuthToken() {
  return authToken;
}

export function setRefreshToken(token) {
  refreshTokenValue = token || null;
  try {
    if (token) localStorage.setItem(REFRESH_TOKEN_KEY, token);
    else localStorage.removeItem(REFRESH_TOKEN_KEY);
  } catch { /* localStorage bloklañan bŏlişi mumkin */ }
}

export function getRefreshToken() {
  return refreshTokenValue;
}

// Logout yoki "sessiya butunlay yaroqsiz" holatida — ikkalasini ham tozalaydi
export function clearAuthTokens() {
  setAuthToken(null);
  setRefreshToken(null);
}

// MongoDB `_id` ni `id` ga ham nusxalaymиz (rekursiv).
// Sabab: backend `_id` (ObjectId) beradi, UI kодда `.id` ishlatiladi.
// Şu tufayli heç qayerда `undefined` id bŏlmaydi va serverга tŏğri ObjectId ketadi.
function normalizeIds(data) {
  if (Array.isArray(data)) return data.map(normalizeIds);
  if (data && typeof data === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(data)) {
      out[k] = normalizeIds(v);
    }
    // _id bor va id yŏq bŏlsa — id ni qŏşamiz (string kŏrinişда)
    if (out._id !== undefined && out.id === undefined) {
      out.id = String(out._id);
    }
    return out;
  }
  return data;
}

// Umumiy fetch — AbortController (signal) qŏllab-quvvatlaydi, JWT qŏshadi.
async function doFetch(path, { signal, ...options } = {}) {
  const url = `${API_BASE}${path}`;
  let res;
  // Native ilovada versiya/qurilma ID tayyor bŏlsin (kŏpi bilan ~0.8 s, faqat birinçi sŏrovlarda)
  await clientReady;
  try {
    /*
     * resilientFetch: 15 s vaqt çegarasi + ŏqiş sŏrovlarida
     * server qayta işga tuşganda qayta urinish. Yoziş
     * sŏrovlari (buyurtma, tŏlov) heç qaçon takrorlanmaydi.
     */
    res = await resilientFetch(url, {
      ...options,
      signal,
      headers: {
        'Content-Type': 'application/json',
        ...clientHeaders(),   // qayerdan: ios | android | telegram | web (lib/clientInfo.js)
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        ...(options.headers || {}),
      },
    });
  } catch (e) {
    // Tarmoq darajasidagi xato: CORS, Mixed Content (HTTPS→HTTP), server ŏçiq
    if (e.name === 'AbortError') throw e;
    // Vaqt çegarasi — ŏz tuşunarli xabari bilan qaytadi
    if (e.kind === 'timeout') throw e;
    const err = new Error('Serverga ulanib bŏlmadi');
    err.kind = 'network';
    err.url = url;
    err.detail = e.message;
    throw err;
  }
  return res;
}

/*
 * Bir vaqtda bir neçta sŏrov 401 qaytarsa (masalan sahifa
 * oçilganda 5 ta parallel sŏrov), HAR BIRI ALOHIDA
 * /auth/refresh çaqirmasin — bitta "inflight" promise'ni
 * hammasi kutadi (deduplication).
 */
let refreshPromise = null;

/*
 * Saqlañan refresh token bormi.
 *
 * NIMA UÇUN KERAK: accessToken sessionStorage'da — brauzer yoki
 * tab yopilganda ŎCHADI. refreshToken esa localStorage'da qoladi.
 * Ilova oçilganda "kirganmi?" degan savolga faqat accessToken
 * bŏyiça javob berilsa, allaqaçon rŏyxatdan ŏtgan mijozga
 * HAR SAFAR kiriş ekrani kŏrsatilardi.
 */
export function hasRefreshToken() {
  return Boolean(refreshTokenValue);
}

/*
 * Ilova oçilişida sessiyani jimgina tiklash. Muvaffaqiyatli
 * bŏlsa mijoz kiriş ekranini umuman kŏrmaydi.
 */
export async function restoreSession() {
  if (authToken) return true;
  if (!refreshTokenValue) return false;
  return refreshAccessToken();
}

async function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      if (!refreshTokenValue) return false;
      try {
        const res = await fetch(`${API_BASE}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken: refreshTokenValue }),
        });
        if (!res.ok) { clearAuthTokens(); return false; }
        const data = await res.json();
        setAuthToken(data.accessToken);
        setRefreshToken(data.refreshToken);
        return true;
      } catch {
        return false; // tarmoq xatosi — tokenlarni SAQLAB QOLAMIZ, keyiñi urinişda qayta sinaladi
      }
    })().finally(() => { refreshPromise = null; });
  }
  return refreshPromise;
}

async function apiFetch(rawPath, opts = {}) {
  // Katalog rŏyxatlariga tanlañan tuman (flaglar yoqilgan bŏlsa); aks holda path AYNAN ŏzgarmaydi — lib/catalogDistrict.js
  const path = withCatalogDistrict(rawPath, opts.method);
  let res = await doFetch(path, opts);

  /*
   * 401 kelsa — accessToken muddati tugagan bŏlişi mumkin.
   * /auth/* sŏrovlariniñ ŏzini qayta urinmaymiz (cheksiz
   * rekursiya: refresh sŏrovi 401 qaytarsa, uni refresh
   * qilişga uriniş ma'nosiz).
   */
  if (res.status === 401 && !path.startsWith('/auth/') && refreshTokenValue) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      res = await doFetch(path, opts); // bir marta qayta uriniş
    }
  }

  if (!res.ok) {
    /*
     * Serverniñ haqiqiy sababi ({ error: '...' }) ŏqib
     * olinadi. Avval bu taşlab yuborilardi va foydalanuvçi
     * har doim "Server xatosi (400)" kabi umumiy xabar kŏrardi
     * — masalan "Telefon raqam notŏğri" ŏrniga.
     */
    let serverMessage = '';
    let body = null;
    try {
      body = await res.clone().json();
      serverMessage = body?.error || '';
    } catch { /* JSON emas yoki bŏş — umumiy xabar qoladi */ }

    // Admin bloklagan mijoz — butun ilova "Hisob bloklañan" oynasiga ŏtadi (App.jsx)
    if (body?.code === 'USER_BLOCKED') {
      useRestrictions.getState().setBlocked({ reason: body.reason || '', at: body.blockedAt || null });
    }

    const err = new Error(serverMessage || `Server xatosi (${res.status})`);
    err.status = res.status;
    err.kind = 'http';
    err.url = `${API_BASE}${path}`;
    err.code = body?.code || '';
    err.data = body;
    throw err;
  }
  if (res.status === 204) return null;
  const json = await res.json();
  return normalizeIds(json);
}

/*
 * Xarita konfiguratsiyasi (mapsKey) sessiya davomida ŎZGARMAYDI —
 * har safar manzil oynasi oçilganda (yoki bron xaritasi kŏrsatilganda)
 * qayta sŏralişi şart emas. Bitta promise keş qilinadi; xato
 * bŏlsa keşdan çiqariladi — keyiñi çaqiruv qayta urinadi.
 */
let mapsConfigPromise = null;
function fetchMapsConfig(opts) {
  if (!mapsConfigPromise) {
    mapsConfigPromise = apiFetch('/maps/config', opts).catch((e) => {
      mapsConfigPromise = null;
      throw e;
    });
  }
  return mapsConfigPromise;
}

export const api = {
  // ===== Xarita =====
  // Yandex JS API kaliti — server domenga cheklab beradi,
  // kodda saqlanmaydi. Kesh: fetchMapsConfig (yuqorida).
  getMapsConfig: (opts) => fetchMapsConfig(opts),
  // Koordinatadan manzil (kalit serverda qoladi — proksi)
  reverseGeocodeYandex: (lat, lng, opts) =>
    apiFetch(`/maps/reverse?lat=${lat}&lng=${lng}`, opts),

  // ===== Katalog =====
  getBanners: (opts) => apiFetch('/banners', opts),
  // LokmaGo sovğa-bonusi: savatdagi har restoran uçun "sovğa bor / yana X sŏm"
  quoteGifts: (body) => apiFetch('/gift-bonus/quote', { method: 'POST', body: JSON.stringify(body) }),
  // Reklama oynalari (admin boşqaradi): faol rŏyxat va kŏrildi/bosildi soni
  getPromoModals: () => apiFetch('/promo-modals/active'),
  trackPromoModal: (id, kind, btn) => apiFetch(`/promo-modals/${id}/track`, { method: 'POST', body: JSON.stringify(Number.isInteger(btn) ? { kind, btn } : { kind }) }),
  // Lokma Market sahifasi bannerlari (admin: Bannerlar → "Lokma Market")
  getMarketBanners: (opts) => apiFetch('/banners?placement=market', opts),
  // Restoran/taom reklamalari — admin tasdiqlagan, boş sahifa banneriga qŏşiladi
  getBannerAds: (opts) => apiFetch('/ads/banner', opts),
  clickAd: (id) => apiFetch(`/ads/${id}/click`, { method: 'POST' }),

  getRestaurants: async (opts) => {
    const res = await apiFetch('/restaurants?limit=50', opts);
    return Array.isArray(res) ? res : (res.items ?? []);
  },

  getRestaurant: (id, opts) => apiFetch(`/restaurants/${id}`, opts),

  getDishes: (restaurantId, opts) => apiFetch(`/restaurants/${restaurantId}/dishes`, opts),

  // Katta dŏkon menyusi: bŏlimlar rŏyxati (yengil) va bŏlim bŏyiça kursor-sahifa
  // preview=N — birinçi N bŏlimniñ 1-sahifasi şu javobda (sekin internetda sŏrovlar zanjiri qisqaradi)
  // Ilova versiyasi va dŏkon havolalari (majburiy/ixtiyoriy yañilaniş, "ilovani yuklab oliş")
  getAppConfig: (opts) => apiFetch('/app/config', opts),
  // Taom takliflari push'i (faqat ilova): token, rozilik/til/tuman, bildirişnoma bosildi
  registerPush: (body) => apiFetch('/app/push/register', { method: 'POST', body: JSON.stringify(body) }),
  pushPrefs: (body) => apiFetch('/app/push/prefs', { method: 'POST', body: JSON.stringify(body) }),
  pushOpened: (body) => apiFetch('/app/push/opened', { method: 'POST', body: JSON.stringify(body) }),
  getMenuIndex: (restaurantId, { preview = 0, signal } = {}) =>
    apiFetch(`/restaurants/${restaurantId}/menu/index${preview ? `?preview=${preview}` : ''}`, { signal }),
  getMenuItems: (restaurantId, { section = '', cursor = '', limit = 24, signal } = {}) => {
    const q = new URLSearchParams();
    if (section) q.set('section', section);
    if (cursor) q.set('cursor', cursor);
    q.set('limit', String(limit));
    return apiFetch(`/restaurants/${restaurantId}/menu/items?${q}`, { signal });
  },

  /**
   * Bron oldindan buyurtma ekrani (PreOrderScreen) uçun menyu —
   * restoranniñ ŏz narxida (yetkazish ustamasi va mijoz xizmat
   * haqisiz), çunki mehmon zalga kelib yeydi, yetkaziş emas.
   *
   * MUHIM: bu endpoint DineInConfig (QR/Kiosk zal buyurtmasi
   * yoqilgan-yoqilmaganligi) bilan BOĞLIQ EMAS — bular ikkita
   * mustaqil funksiya. Ilgari /dine-in/menu/:id işlatilardi, u esa
   * "Dine-in faol emas" deb rad etardi agar restoran QR/Kiosk
   * funksiyasini yoqmagan bŏlsa — garçi bron oldindan
   * buyurtmasiniñ buña heç qanday aloqasi yŏq edi.
   */
  getReservationMenu: (restaurantId, opts) => apiFetch(`/reservations/menu/${restaurantId}`, opts),

  getDish: (id, opts) => apiFetch(`/dishes/${id}`, opts),

  getTrendingDishes: (opts) => apiFetch('/dishes/trending', opts),

  getDiscountedDishes: (opts) => apiFetch('/dishes/discounted', opts),

  // Barça restoranlar taomlarи aralaş (bosh sahifа)
  getAllDishes: async (opts) => {
    const res = await apiFetch('/dishes/all?limit=50', opts);
    return Array.isArray(res) ? res : (res.items ?? []);
  },

  /*
   * "Barçasi" sahifasi uçun — sahifalab (cursor) yuklaydigan
   * tŏliq rŏyxat. getAllDishes'dan FARQI: xom { items, nextCursor,
   * hasMore } qaytaradi (massivga siqilmaydi), şunda "Yana
   * kŏrsatiş" tugmasi işlay oladi. Mavjud getAllDishes'ga
   * TEGILMADI — Splash va HomePage undan ŏzgarişsiz foydalanadi.
   */
  /*
   * fair=true — boş sahifa: restoranlar navbatma-navbat (server).
   * seed — sessiya uruği: qayta sŏrovda tartib bir xil qoladi.
   * Ikkalasi ixtiyoriy; berilmasa xatti-harakat avvalgidek.
   */
  getDishesFeed: async ({ discounted, category, cursor, limit = 24, fair, seed, signal } = {}) => {
    const params = new URLSearchParams({ limit: String(limit) });
    if (discounted === true) params.set('discounted', '1');
    else if (discounted === false) params.set('discounted', '0');
    if (category && category !== 'all') params.set('category', category);
    if (cursor) params.set('cursor', cursor);
    if (fair) params.set('fair', '1');
    if (fair && Number.isInteger(seed) && !cursor) params.set('seed', String(seed));
    return apiFetch(`/dishes/all?${params.toString()}`, { signal });
  },

  // ===== Lokma Market (dŏkonlar) va bŏlim ruxsatlari =====
  // Qaysi bŏlimlar şu mijozga oçiq — server .env: LOKMA_MARKET_ACCESS / LOKMA_WEDDING_ACCESS
  getFeatures: (opts) => apiFetch('/features', opts),
  // Tumanlar rŏyxati (+ server yoqgan bŏlsa ixtiyoriy `boundaries` metama'lumoti) va koordinata → tuman
  getDistricts: (opts) => apiFetch('/districts', opts),
  // acc (ixtiyoriy) — past aniqlikdagi nuqta: server butun doira bitta tumanda bŏlsagina matched qaytaradi
  resolveDistrict: (lat, lng, { lang, signal, acc } = {}) => apiFetch(`/location/resolve?lat=${Number(lat).toFixed(6)}&lng=${Number(lng).toFixed(6)}${lang ? `&lang=${lang}` : ''}${Number.isFinite(acc) && acc > 0 ? `&acc=${Math.min(Math.ceil(acc), 3000)}` : ''}`, { signal }),
  // Mijozniñ ŏz tŏyxona bronlari (Lokma profilidagi telefon bŏyiça, server tekşiradi)
  getWeddingBookings: () => apiFetch('/weddings/my-bookings'),
  cancelWeddingBooking: (id) => apiFetch(`/weddings/my-bookings/${id}/cancel`, { method: 'POST' }),
  getMarketCategories: (opts) => apiFetch('/market/categories', opts),
  getMarketStores: async (opts) => {
    const res = await apiFetch('/market/stores?limit=50', opts);
    return Array.isArray(res) ? res : (res.items ?? []);
  },
  // Dŏkon mahsulotlari — /dishes/all bilan bir xil format (cursor, fair, discounted)
  getMarketProducts: async ({ discounted, category, catalogCategory, cursor, limit = 24, fair, seed, q, signal } = {}) => {
    const params = new URLSearchParams({ limit: String(limit) });
    if (q) params.set('q', q); // nom / brend / shtrix-kod bŏyiça qidiruv
    if (discounted === true) params.set('discounted', '1');
    else if (discounted === false) params.set('discounted', '0');
    if (category && category !== 'all') params.set('category', category);
    // Market kategoriyasi (katalog kaliti: çoy, konfetlar, sut_mahsulotlari...) — server `category` parametri bŏyiça qidiradi
    if (catalogCategory && catalogCategory !== 'all') params.set('category', catalogCategory);
    if (cursor) params.set('cursor', cursor);
    if (fair) params.set('fair', '1');
    if (fair && Number.isInteger(seed) && !cursor) params.set('seed', String(seed));
    return apiFetch(`/market/products?${params.toString()}`, { signal });
  },

  // ===== Auth =====
  // Eslatma: haqiqiy login oqimi src/lib/telegram.js da (Telegram
  // WebApp obyektidan initData olish alohida logika talab qiladi),
  // şu funksiya hozirça IŞLATILMAYDI — kelajakda şu yerga
  // kŏçiriş mumkin bŏlişi uçun saqlanmoqda.
  loginTelegram: (initData, startParam) =>
    apiFetch('/auth/telegram', {
      method: 'POST',
      body: JSON.stringify({ initData, startParam }),
    }),

  // Access token muddati tugaganda apiFetch ŏzi avtomatik
  // çaqiradi (yuqoridagi refreshAccessToken) — bu funksiya
  // qŏlda refresh qiliş kerak bŏlgan kam uçraydigan holatlar
  // uçun (masalan ilova fon-oldinga qaytganda tekşiriş)
  refreshSession: () => apiFetch('/auth/refresh', {
    method: 'POST',
    body: JSON.stringify({ refreshToken: getRefreshToken() }),
  }),

  // Joriy qurilmadagi sessiyani serverda bekor qiladi (Session.revokedAt)
  // — mahalliy tokenlarni tozalash CHAQIRUVCHI tomonda (masalan
  // ProfilePage) clearAuthTokens() orqali alohida qilinadi.
  logoutSession: () => apiFetch('/auth/logout', {
    method: 'POST',
    body: JSON.stringify({ refreshToken: getRefreshToken() }),
  }),

  // GET/PATCH /users/me — Auth fundamenti profil API'si. Web
  // login (Login Widget) oqimida token allaqaçon mavjud bŏlgaç
  // profilni şu orqali olamiz (Mini App'dagi kabi Telegram.WebApp
  // obyekti mavjud emas, undan lokal ŏqib bŏlmaydi).
  getMe: () => apiFetch('/users/me', { method: 'GET' }),
  // Hisobni ŏçiriş (App Store 5.1.1(v)) — faqat server qŏllasa (capabilities.accountDeletion)
  deleteAccount: () => apiFetch('/users/me', { method: 'DELETE', body: JSON.stringify({ confirm: true }) }),
  updateMe: (patch) => apiFetch('/users/me', { method: 'PATCH', body: JSON.stringify(patch) }),

  // ===== Buyurtma =====
  createOrder: (payload) =>
    apiFetch('/orders', { method: 'POST', body: JSON.stringify(payload) }),

  // Mening buyurtmalarim (server tarixi)
  getMyOrders: () => apiFetch('/orders', { method: 'GET' }),
  cancelOrder: (id) => apiFetch(`/orders/${id}/cancel`, { method: 'PATCH' }),

  getActiveOrders: (opts) => apiFetch('/orders/active', { method: 'GET', ...opts }),
  // Bitta buyurtma — karta tŏlovi tasdiqlañanini tekşiriş uçun
  getOrder: (id) => apiFetch(`/orders/${id}`, { method: 'GET' }),
  // Kuzatuv sahifasi uçun HAQIQIY ma'lumot (vaqt çiziği, ETA, kuryer, joylaşuv) — server: services/orderTrack.js
  getOrderTrack: (id, opts) => apiFetch(`/orders/${id}/track`, { method: 'GET', ...opts }),
  // Restoran raqamini botdan Telegram kontakt kartasi sifatida yuboradi (server: services/restaurantContact.js)
  callRestaurant: (id) => apiFetch(`/orders/${id}/call-restaurant`, { method: 'POST' }),
  // "Kutyapman" — tasdiqlaş tugmalari 15 daqiqaga yaşiriladi (server: POST /orders/:id/delivery-wait)
  deliveryWait: (id) => apiFetch(`/orders/${id}/delivery-wait`, { method: 'POST' }),
  // Xaritadagi yŏl çiziği — haqiqiy kŏçalar bŏylab (server: services/routeGeometry.js)
  getOrderRoute: (id, opts) => apiFetch(`/orders/${id}/route`, { method: 'GET', ...opts }),

  getOrderGroup: (groupId) => apiFetch(`/orders/group/${groupId}`, { method: 'GET' }),

  confirmDelivery: (orderId, rating, comment) =>
    apiFetch(`/orders/${orderId}/confirm`, {
      method: 'PATCH',
      body: JSON.stringify({ rating, comment }),
    }),

  // ===== Manzillar (serverda saqlanadi) =====
  getAddresses: () => apiFetch('/addresses', { method: 'GET' }),
  createAddress: (data) => apiFetch('/addresses', { method: 'POST', body: JSON.stringify(data) }),
  updateAddress: (id, data) => apiFetch(`/addresses/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteAddress: (id) => apiFetch(`/addresses/${id}`, { method: 'DELETE' }),
  setDefaultAddress: (id) => apiFetch(`/addresses/${id}/default`, { method: 'PATCH' }),

  // ===== Tŏlov tizimlari =====
  // Server vaqti — iş vaqtini tŏğri hisoblaş uçun
  // Yetkaziş masofasi va narxi
  /*
   * `subtotal` — bepul yetkaziş çegarasi server tomonda
   * qŏllanişi uchun. Usiz mijoz çegaradan oşgan buyurtmada
   * ham tŏliq yetkaziş narxini kŏrardi.
   */
  getDeliveryQuote: (restaurantId, lat, lng, subtotal = 0) =>
    apiFetch(`/maps/delivery-quote?restaurantId=${restaurantId}&lat=${lat}&lng=${lng}`
      + `&subtotal=${Math.max(0, Math.round(Number(subtotal) || 0))}`),

  getServerTime: () => apiFetch('/time', { method: 'GET' }),

  getPaymentStatus: () => apiFetch('/payments/status', { method: 'GET' }),
  getPaymentLink: (orderId, provider) =>
    apiFetch(`/payments/link/${orderId}?provider=${provider}`, { method: 'GET' }),

  /*
   * ═══ "TŎLOV KARTALARI" API'SI OLIB TAŞLANDI ═══
   * Tekşirib çiqilganda: saqlañan kartani tanlaş haqiqiy
   * tŏlovga (Click/Paynet) heç qanday ta'sir qilmasdi — mijoz
   * baribir Click/Paynet sahifasida kartani qayta tanlardi.
   * Backend'dagi haqiqiy Click karta-token API'si
   * (services/clickCardToken.js) tegilmadi — kerak bŏlsa
   * kelajakda tŏğri ulaş mumkin.
   */

  // ===== Qŏllab-quvvatlash çati =====
  getSupportChat: () => apiFetch('/support/chat', { method: 'GET' }),
  // Boşlanğiç "online/offline" holati — socket ulanişidan oldin
  getSupportPresence: () => apiFetch('/support/presence', { method: 'GET' }),
  sendSupportMessage: (text) => apiFetch('/support/message', { method: 'POST', body: JSON.stringify({ text }) }),

  // ===== Referral =====
  getReferralInfo: () => apiFetch('/referral/me', { method: 'GET' }),
  getSubscription: () => apiFetch('/referral/subscription', { method: 'GET' }),

  // ===== Bron =====
  getMyReservations: () => apiFetch('/reservations/my', { method: 'GET' }),
  cancelReservation: (id) => apiFetch(`/reservations/${id}/cancel`, { method: 'PATCH' }),
  createReservation: (payload) =>
    apiFetch('/reservations', { method: 'POST', body: JSON.stringify(payload) }),

  // ===== Tŏlov =====
  createPayment: (orderId, provider) =>
    apiFetch('/payments/create', {
      method: 'POST',
      body: JSON.stringify({ orderId, provider }),
    }),
};
