// LokmaGo API mijozi — faqat real backend (Express + MongoDB).
// Mock/demo rejim yo'q: barcha ma'lumot serverdan keladi.

import { withCatalogDistrict } from '@/lib/catalogDistrict';
import { recordApiTiming, setPerfSender } from '@/lib/apiPerf';
import { clientHeaders, clientReady, clientInfo } from '@/lib/clientInfo';
import { viewerId } from '@/lib/promoViewer';
import { useRestrictions } from '@/store/restrictions';
import { resilientFetch } from '@/lib/resilientFetch';
import { ensureClientSession, signedHeaders, invalidateClientSession, serverEnforces, hasSession } from '@/lib/clientSession';

export const API_BASE = import.meta.env.VITE_API_URL ?? '/api';

// Ilova o'lchagan API vaqtlari → jonli monitoring (lib/apiPerf.js). Oddiy fetch: imzo/qayta urinish shart emas, xato — jim.
setPerfSender((items) => fetch(`${API_BASE}/v1/app/perf`, {
  method: 'POST', keepalive: true,
  headers: { 'Content-Type': 'application/json', ...clientHeaders() },
  body: JSON.stringify({ channel: clientInfo().channel, items }),
}).catch(() => {}));

/*
 * ===== AUTH TOKENLARI =====
 *
 * accessToken — qisqa muddatli (server: 1 soat), HAR SO'ROVDA
 * Authorization header'da yuboriladi. sessionStorage'da (sahifa
 * yangilanganda saqlanadi, tab/brauzer yopilganda yo'qoladi —
 * ESKI xatti-harakat, o'zgartirilmadi).
 *
 * refreshToken — uzoq muddatli (server: 30 kun), FAQAT accessToken
 * muddati tugaganda (401 kelganda) ishlatiladi. localStorage'da —
 * accessToken'dan farqli, chunki uning butun maqsadi FOYDALANUVCHINI
 * TAB/BRAUZER YOPILGANDAN KEYIN HAM ESLAB QOLISH (sessionStorage'ga
 * qo'ysak, refresh token'ning uzoq-muddatliligi ma'nosiz qolardi).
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
  } catch { /* sessionStorage bloklangan bo'lishi mumkin */ }
}

export function getAuthToken() {
  return authToken;
}

export function setRefreshToken(token) {
  refreshTokenValue = token || null;
  try {
    if (token) localStorage.setItem(REFRESH_TOKEN_KEY, token);
    else localStorage.removeItem(REFRESH_TOKEN_KEY);
  } catch { /* localStorage bloklangan bo'lishi mumkin */ }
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
// Shu tufayli hech qayerда `undefined` id bo'lmaydi va serverга to'g'ri ObjectId ketadi.
function normalizeIds(data) {
  if (Array.isArray(data)) return data.map(normalizeIds);
  if (data && typeof data === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(data)) {
      out[k] = normalizeIds(v);
    }
    // _id bor va id yo'q bo'lsa — id ni qo'shamiz (string ko'rinishда)
    if (out._id !== undefined && out.id === undefined) {
      out.id = String(out._id);
    }
    return out;
  }
  return data;
}

// Umumiy fetch — AbortController (signal) qo'llab-quvvatlaydi, JWT qo'shadi.
async function doFetch(path, { signal, ...options } = {}) {
  const url = `${API_BASE}${path}`;
  let res;
  // Native ilovada versiya/qurilma ID tayyor bo'lsin (ko'pi bilan ~0.8 s, faqat birinchi so'rovlarda)
  await clientReady;
  /*
   * Rasmiy ilova sessiyasi (lib/clientSession.js). Odatda KUTILMAYDI — fonda olinadi, tayyor bo'lgach
   * keyingi so'rovlar imzolanadi. Faqat server avval "enforce" degan bo'lsa (yoki forceSession) — kutiladi
   * (ko'pi bilan ~6 s; xato bo'lsa baribir yuboriladi).
   */
  const sessionTask = ensureClientSession({
    apiBase: API_BASE,
    force: Boolean(options.forceSession),
    info: () => { const c = clientInfo(); return { channel: c.channel, deviceId: c.deviceId || viewerId() || '' }; },
  });
  if (options.forceSession || (serverEnforces() && !hasSession())) await sessionTask;
  // Ilova endigina ochildi, sessiya yo'lda — birinchi so'rovlar ko'pi bilan 1.2 s kutadi (odatda bitta aylanma,
  // ~0.2 s). Shunda monitor statistikasi toza bo'ladi va enforce'da 401 → qayta urinish aylanmasi bo'lmaydi.
  else if (!hasSession()) await Promise.race([sessionTask, new Promise((r) => setTimeout(r, 1200))]);
  const method = String(options.method || 'GET').toUpperCase();
  const { forceSession, ...fetchOptions } = options;
  const t0 = performance.now();
  try {
    /*
     * resilientFetch: 15 s vaqt chegarasi + o'qish so'rovlarida
     * server qayta ishga tushganda qayta urinish. Yozish
     * so'rovlari (buyurtma, to'lov) hech qachon takrorlanmaydi.
     */
    res = await resilientFetch(url, {
      ...fetchOptions,
      signal,
      beforeAttempt: () => signedHeaders({ apiBase: API_BASE, method, path, body: fetchOptions.body }),
      headers: {
        'Content-Type': 'application/json',
        ...clientHeaders(),   // qayerdan: ios | android | telegram | web (lib/clientInfo.js)
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        ...(options.headers || {}),
      },
    });
  } catch (e) {
    // Tarmoq darajasidagi xato: CORS, Mixed Content (HTTPS→HTTP), server o'chiq
    if (e.name === 'AbortError') throw e;
    recordApiTiming({ path, method, ms: performance.now() - t0, status: 0, ok: false });
    // Vaqt chegarasi — o'z tushunarli xabari bilan qaytadi
    if (e.kind === 'timeout') throw e;
    const err = new Error('Serverga ulanib bo‘lmadi');
    err.kind = 'network';
    err.url = url;
    err.detail = e.message;
    throw err;
  }
  recordApiTiming({ path, method, ms: performance.now() - t0, status: res.status, ok: res.ok });
  return res;
}

/*
 * Bir vaqtda bir nechta so'rov 401 qaytarsa (masalan sahifa
 * ochilganda 5 ta parallel so'rov), HAR BIRI ALOHIDA
 * /auth/refresh chaqirmasin — bitta "inflight" promise'ni
 * hammasi kutadi (deduplication).
 */
let refreshPromise = null;

/*
 * Saqlangan refresh token bormi.
 *
 * NIMA UCHUN KERAK: accessToken sessionStorage'da — brauzer yoki
 * tab yopilganda O'CHADI. refreshToken esa localStorage'da qoladi.
 * Ilova ochilganda "kirganmi?" degan savolga faqat accessToken
 * bo'yicha javob berilsa, allaqachon ro'yxatdan o'tgan mijozga
 * HAR SAFAR kirish ekrani ko'rsatilardi.
 */
export function hasRefreshToken() {
  return Boolean(refreshTokenValue);
}

/*
 * Ilova ochilishida sessiyani jimgina tiklash. Muvaffaqiyatli
 * bo'lsa mijoz kirish ekranini umuman ko'rmaydi.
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
        return false; // tarmoq xatosi — tokenlarni SAQLAB QOLAMIZ, keyingi urinishda qayta sinaladi
      }
    })().finally(() => { refreshPromise = null; });
  }
  return refreshPromise;
}

async function apiFetch(rawPath, opts = {}) {
  // Katalog ro'yxatlariga tanlangan tuman (flaglar yoqilgan bo'lsa); aks holda path AYNAN o'zgarmaydi — lib/catalogDistrict.js
  const path = withCatalogDistrict(rawPath, opts.method);
  let res = await doFetch(path, opts);

  /*
   * Server rasmiy ilova isbotini so'radi (enforce rejim) yoki imzo eskirdi/yaroqsiz (soat farqi, sessiya
   * muddati) — sessiyani YANGILAB bir marta qayta urinamiz. Mijoz hech narsa sezmaydi.
   */
  if (res.status === 401 && !path.startsWith('/auth/')) {
    let code = '';
    try { code = (await res.clone().json())?.code || ''; } catch { /* JSON emas */ }
    if (code === 'CLIENT_PROOF_REQUIRED' || code === 'SIGNATURE_INVALID' || code === 'SIGNATURE_STALE') {
      invalidateClientSession();
      res = await doFetch(path, { ...opts, forceSession: true });
    }
  }

  /*
   * 401 kelsa — accessToken muddati tugagan bo'lishi mumkin.
   * /auth/* so'rovlarining o'zini qayta urinmaymiz (cheksiz
   * rekursiya: refresh so'rovi 401 qaytarsa, uni refresh
   * qilishga urinish ma'nosiz).
   */
  if (res.status === 401 && !path.startsWith('/auth/') && refreshTokenValue) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      res = await doFetch(path, opts); // bir marta qayta urinish
    }
  }

  if (!res.ok) {
    /*
     * Serverning haqiqiy sababi ({ error: '...' }) o'qib
     * olinadi. Avval bu tashlab yuborilardi va foydalanuvchi
     * har doim "Server xatosi (400)" kabi umumiy xabar ko'rardi
     * — masalan "Telefon raqam noto'g'ri" o'rniga.
     */
    let serverMessage = '';
    let body = null;
    try {
      body = await res.clone().json();
      serverMessage = body?.error || '';
    } catch { /* JSON emas yoki bo'sh — umumiy xabar qoladi */ }

    // Admin bloklagan mijoz — butun ilova "Hisob bloklangan" oynasiga o'tadi (App.jsx)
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
 * Xarita konfiguratsiyasi (mapsKey) sessiya davomida O'ZGARMAYDI —
 * har safar manzil oynasi ochilganda (yoki bron xaritasi ko'rsatilganda)
 * qayta so'ralishi shart emas. Bitta promise kesh qilinadi; xato
 * bo'lsa keshdan chiqariladi — keyingi chaqiruv qayta urinadi.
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
  // LokmaGo sovg'a-bonusi: savatdagi har restoran uchun "sovg'a bor / yana X so'm"
  quoteGifts: (body) => apiFetch('/gift-bonus/quote', { method: 'POST', body: JSON.stringify(body) }),
  // Reklama oynalari (admin boshqaradi): faol ro'yxat va ko'rildi/bosildi soni
  getPromoModals: () => apiFetch('/promo-modals/active'),
  trackPromoModal: (id, kind, btn) => apiFetch(`/promo-modals/${id}/track`, { method: 'POST', body: JSON.stringify(Number.isInteger(btn) ? { kind, btn } : { kind }) }),
  // Lokma Market sahifasi bannerlari (admin: Bannerlar → "Lokma Market")
  getMarketBanners: (opts) => apiFetch('/banners?placement=market', opts),
  // Restoran/taom reklamalari — admin tasdiqlagan, bosh sahifa banneriga qo'shiladi
  getBannerAds: (opts) => apiFetch('/ads/banner', opts),
  clickAd: (id) => apiFetch(`/ads/${id}/click`, { method: 'POST' }),

  getRestaurants: async (opts) => {
    const res = await apiFetch('/restaurants?limit=50', opts);
    return Array.isArray(res) ? res : (res.items ?? []);
  },

  getRestaurant: (id, opts) => apiFetch(`/restaurants/${id}`, opts),

  getDishes: (restaurantId, opts) => apiFetch(`/restaurants/${restaurantId}/dishes`, opts),

  // Katta do'kon menyusi: bo'limlar ro'yxati (yengil) va bo'lim bo'yicha kursor-sahifa
  // preview=N — birinchi N bo'limning 1-sahifasi shu javobda (sekin internetda so'rovlar zanjiri qisqaradi)
  // Ilova versiyasi va do'kon havolalari (majburiy/ixtiyoriy yangilanish, "ilovani yuklab olish")
  getAppConfig: (opts) => apiFetch('/app/config', opts),
  // Markaziy versiya nazorati (lib/versionPolicy.js): ilova ochilganda yangilash qarori + analitika
  getVersionPolicy: (lang, opts) => apiFetch(`/v1/app/version?lang=${encodeURIComponent(lang || 'uz')}`, opts),
  // Ilova ikonkasi (admin: "Ilova ikonkasi"): bugungi mavzu — supported = ilovadagi ikonkalar (lib/appIconPolicy.js)
  getAppIcon: (supported) => apiFetch(`/v1/app/icon?supported=${encodeURIComponent(supported || '')}`),
  postUpdateEvents: (events) => apiFetch('/v1/app/update-events', { method: 'POST', body: JSON.stringify({ events }) }),
  // Taom takliflari push'i (faqat ilova): token, rozilik/til/tuman, bildirishnoma bosildi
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
   * Bron oldindan buyurtma ekrani (PreOrderScreen) uchun menyu —
   * restoranning o'z narxida (yetkazish ustamasi va mijoz xizmat
   * haqisiz), chunki mehmon zalga kelib yeydi, yetkazish emas.
   *
   * MUHIM: bu endpoint DineInConfig (QR/Kiosk zal buyurtmasi
   * yoqilgan-yoqilmaganligi) bilan BOG'LIQ EMAS — bular ikkita
   * mustaqil funksiya. Ilgari /dine-in/menu/:id ishlatilardi, u esa
   * "Dine-in faol emas" deb rad etardi agar restoran QR/Kiosk
   * funksiyasini yoqmagan bo'lsa — garchi bron oldindan
   * buyurtmasining bunga hech qanday aloqasi yo'q edi.
   */
  getReservationMenu: (restaurantId, opts) => apiFetch(`/reservations/menu/${restaurantId}`, opts),

  getDish: (id, opts) => apiFetch(`/dishes/${id}`, opts),

  getTrendingDishes: (opts) => apiFetch('/dishes/trending', opts),

  getDiscountedDishes: (opts) => apiFetch('/dishes/discounted', opts),

  // Barcha restoranlar taomlarи aralash (bosh sahifа)
  getAllDishes: async (opts) => {
    const res = await apiFetch('/dishes/all?limit=50', opts);
    return Array.isArray(res) ? res : (res.items ?? []);
  },

  /*
   * "Barchasi" sahifasi uchun — sahifalab (cursor) yuklaydigan
   * to'liq ro'yxat. getAllDishes'dan FARQI: xom { items, nextCursor,
   * hasMore } qaytaradi (massivga siqilmaydi), shunda "Yana
   * ko'rsatish" tugmasi ishlay oladi. Mavjud getAllDishes'ga
   * TEGILMADI — Splash va HomePage undan o'zgarishsiz foydalanadi.
   */
  /*
   * fair=true — bosh sahifa: restoranlar navbatma-navbat (server).
   * seed — sessiya urug'i: qayta so'rovda tartib bir xil qoladi.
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

  // ===== Lokma Market (do'konlar) va bo'lim ruxsatlari =====
  // Qaysi bo'limlar shu mijozga ochiq — server .env: LOKMA_MARKET_ACCESS / LOKMA_WEDDING_ACCESS
  getFeatures: (opts) => apiFetch('/features', opts),
  // Tumanlar ro'yxati (+ server yoqgan bo'lsa ixtiyoriy `boundaries` metama'lumoti) va koordinata → tuman
  getDistricts: (opts) => apiFetch('/districts', opts),
  // acc (ixtiyoriy) — past aniqlikdagi nuqta: server butun doira bitta tumanda bo'lsagina matched qaytaradi
  resolveDistrict: (lat, lng, { lang, signal, acc } = {}) => apiFetch(`/location/resolve?lat=${Number(lat).toFixed(6)}&lng=${Number(lng).toFixed(6)}${lang ? `&lang=${lang}` : ''}${Number.isFinite(acc) && acc > 0 ? `&acc=${Math.min(Math.ceil(acc), 3000)}` : ''}`, { signal }),
  // Mijozning o'z to'yxona bronlari (Lokma profilidagi telefon bo'yicha, server tekshiradi)
  getWeddingBookings: () => apiFetch('/weddings/my-bookings'),
  cancelWeddingBooking: (id) => apiFetch(`/weddings/my-bookings/${id}/cancel`, { method: 'POST' }),
  getMarketCategories: (opts) => apiFetch('/market/categories', opts),
  getMarketStores: async (opts) => {
    const res = await apiFetch('/market/stores?limit=50', opts);
    return Array.isArray(res) ? res : (res.items ?? []);
  },
  // Do'kon mahsulotlari — /dishes/all bilan bir xil format (cursor, fair, discounted)
  getMarketProducts: async ({ discounted, category, catalogCategory, cursor, limit = 24, fair, seed, q, signal } = {}) => {
    const params = new URLSearchParams({ limit: String(limit) });
    if (q) params.set('q', q); // nom / brend / shtrix-kod bo'yicha qidiruv
    if (discounted === true) params.set('discounted', '1');
    else if (discounted === false) params.set('discounted', '0');
    if (category && category !== 'all') params.set('category', category);
    // Market kategoriyasi (katalog kaliti: choy, konfetlar, sut_mahsulotlari...) — server `category` parametri bo'yicha qidiradi
    if (catalogCategory && catalogCategory !== 'all') params.set('category', catalogCategory);
    if (cursor) params.set('cursor', cursor);
    if (fair) params.set('fair', '1');
    if (fair && Number.isInteger(seed) && !cursor) params.set('seed', String(seed));
    return apiFetch(`/market/products?${params.toString()}`, { signal });
  },

  // ===== Auth =====
  // Eslatma: haqiqiy login oqimi src/lib/telegram.js da (Telegram
  // WebApp obyektidan initData olish alohida logika talab qiladi),
  // shu funksiya hozircha ISHLATILMAYDI — kelajakda shu yerga
  // ko'chirish mumkin bo'lishi uchun saqlanmoqda.
  loginTelegram: (initData, startParam) =>
    apiFetch('/auth/telegram', {
      method: 'POST',
      body: JSON.stringify({ initData, startParam }),
    }),

  // Access token muddati tugaganda apiFetch o'zi avtomatik
  // chaqiradi (yuqoridagi refreshAccessToken) — bu funksiya
  // qo'lda refresh qilish kerak bo'lgan kam uchraydigan holatlar
  // uchun (masalan ilova fon-oldinga qaytganda tekshirish)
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
  // login (Login Widget) oqimida token allaqachon mavjud bo'lgach
  // profilni shu orqali olamiz (Mini App'dagi kabi Telegram.WebApp
  // obyekti mavjud emas, undan lokal o'qib bo'lmaydi).
  getMe: () => apiFetch('/users/me', { method: 'GET' }),
  // Hisobni o'chirish (App Store 5.1.1(v)) — faqat server qo'llasa (capabilities.accountDeletion)
  deleteAccount: () => apiFetch('/users/me', { method: 'DELETE', body: JSON.stringify({ confirm: true }) }),
  updateMe: (patch) => apiFetch('/users/me', { method: 'PATCH', body: JSON.stringify(patch) }),

  // ===== Buyurtma =====
  createOrder: (payload) =>
    apiFetch('/orders', { method: 'POST', body: JSON.stringify(payload) }),

  // Mening buyurtmalarim (server tarixi)
  getMyOrders: () => apiFetch('/orders', { method: 'GET' }),
  cancelOrder: (id) => apiFetch(`/orders/${id}/cancel`, { method: 'PATCH' }),

  getActiveOrders: (opts) => apiFetch('/orders/active', { method: 'GET', ...opts }),
  // Bitta buyurtma — karta to'lovi tasdiqlanganini tekshirish uchun
  getOrder: (id) => apiFetch(`/orders/${id}`, { method: 'GET' }),
  // Kuzatuv sahifasi uchun HAQIQIY ma'lumot (vaqt chizig'i, ETA, kuryer, joylashuv) — server: services/orderTrack.js
  getOrderTrack: (id, opts) => apiFetch(`/orders/${id}/track`, { method: 'GET', ...opts }),
  // iOS qulf ekranidagi jonli blok (Live Activity) tokeni — server kuryer yo'lda yangilaydi
  setLiveActivity: (id, body) => apiFetch(`/orders/${id}/live-activity`, { method: 'POST', body: JSON.stringify(body) }),
  // Restoran raqamini botdan Telegram kontakt kartasi sifatida yuboradi (server: services/restaurantContact.js)
  callRestaurant: (id) => apiFetch(`/orders/${id}/call-restaurant`, { method: 'POST' }),
  // "Kutyapman" — tasdiqlash tugmalari 15 daqiqaga yashiriladi (server: POST /orders/:id/delivery-wait)
  deliveryWait: (id) => apiFetch(`/orders/${id}/delivery-wait`, { method: 'POST' }),
  // Xaritadagi yo'l chizig'i — haqiqiy ko'chalar bo'ylab (server: services/routeGeometry.js)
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

  // ===== To'lov tizimlari =====
  // Server vaqti — ish vaqtini to'g'ri hisoblash uchun
  // Yetkazish masofasi va narxi
  /*
   * `subtotal` — bepul yetkazish chegarasi server tomonda
   * qo'llanishi uchun. Usiz mijoz chegaradan oshgan buyurtmada
   * ham to'liq yetkazish narxini ko'rardi.
   */
  getDeliveryQuote: (restaurantId, lat, lng, subtotal = 0) =>
    apiFetch(`/maps/delivery-quote?restaurantId=${restaurantId}&lat=${lat}&lng=${lng}`
      + `&subtotal=${Math.max(0, Math.round(Number(subtotal) || 0))}`),

  getServerTime: () => apiFetch('/time', { method: 'GET' }),

  getPaymentStatus: () => apiFetch('/payments/status', { method: 'GET' }),
  getPaymentLink: (orderId, provider) =>
    apiFetch(`/payments/link/${orderId}?provider=${provider}`, { method: 'GET' }),

  /*
   * ═══ "TO'LOV KARTALARI" API'SI OLIB TASHLANDI ═══
   * Tekshirib chiqilganda: saqlangan kartani tanlash haqiqiy
   * to'lovga (Click/Paynet) hech qanday ta'sir qilmasdi — mijoz
   * baribir Click/Paynet sahifasida kartani qayta tanlardi.
   * Backend'dagi haqiqiy Click karta-token API'si
   * (services/clickCardToken.js) tegilmadi — kerak bo'lsa
   * kelajakda to'g'ri ulash mumkin.
   */

  // ===== Qo'llab-quvvatlash chati =====
  getSupportChat: () => apiFetch('/support/chat', { method: 'GET' }),
  // Boshlang'ich "online/offline" holati — socket ulanishidan oldin
  getSupportPresence: () => apiFetch('/support/presence', { method: 'GET' }),
  sendSupportMessage: (text) => apiFetch('/support/message', { method: 'POST', body: JSON.stringify({ text }) }),

  // ===== Referral =====
  getReferralInfo: () => apiFetch('/referral/me', { method: 'GET' }),
  // Bonus & Rewards (server: controllers/bonusRewards.js). Hammasi admin yoqmaguncha o'chiq.
  getBonusConfig: () => apiFetch('/bonus/config', { method: 'GET' }),
  getBonusMe: () => apiFetch('/bonus/me', { method: 'GET' }),
  getBonusHistory: (page = 1) => apiFetch(`/bonus/history?page=${page}`, { method: 'GET' }),
  // Faqat OLDINDAN ko'rsatish: yakuniy chegirmani buyurtma yaratishda server qayta hisoblaydi
  checkPromo: (code, foodTotal) => apiFetch('/promo/check', { method: 'POST', body: JSON.stringify({ code, foodTotal }) }),
  getSubscription: () => apiFetch('/referral/subscription', { method: 'GET' }),

  // ===== Bron =====
  getMyReservations: () => apiFetch('/reservations/my', { method: 'GET' }),
  cancelReservation: (id) => apiFetch(`/reservations/${id}/cancel`, { method: 'PATCH' }),
  createReservation: (payload) =>
    apiFetch('/reservations', { method: 'POST', body: JSON.stringify(payload) }),

  // ===== To'lov =====
  createPayment: (orderId, provider) =>
    apiFetch('/payments/create', {
      method: 'POST',
      body: JSON.stringify({ orderId, provider }),
    }),
};
