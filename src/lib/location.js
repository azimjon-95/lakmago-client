// Joylaşuv oliş va manzilга aylantiriş (reverse geocoding).
// Telegram Mini App'да LocationManager, aks holда brauzer geolocation.
import { getTelegram } from './telegram';
import { api } from '@/api';
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { rememberFix } from './fixCollector.js';

// 1) Joriy koordinatani olish
// Qaytaradi: { lat, lng } yoki xato taşlaydi
/*
 * ═══════════════════════════════════════════════════════════
 * JORIY JOYLAŞUV — ANIQLIK BILAN
 * ═══════════════════════════════════════════════════════════
 *
 * Qaytaradi: { lat, lng, accuracy } — `accuracy` metrda
 * (kichik = aniqroq). Çaqiruvçi şuña qarab mijozdan
 * tasdiq sŏraydi yoki tŏğridan-tŏğri qabul qiladi.
 *
 * AVVALGI KAMÇILIKLAR (tuzatildi):
 *  1) Telegram LocationManager birinçi natijani ANIQLIKNI
 *     TEKŞIRMASDAN qaytarardi — Wi-Fi/tarmoq bŏyiça 1–2 km
 *     xatoli joy ham "aniq" deb ŏtib ketardi.
 *  2) Brauzerda vaqtinça xato (masalan GPS signal yŏqolişi)
 *     kelsa, allaqaçon oliñan YAXŞI natija taşlab yuborilib,
 *     butun jarayon xato bilan tugardi.
 *  3) (0, 0) kabi buzuq koordinata tekshirilmasdi.
 */

// Şu aniqlikka yetganda kutiş tŏxtatiladi (metr)
const GOOD_ENOUGH_M = 20;
// Telegram natijasi şundan yomon bŏlsa — brauzer bilan aniqlaştiramiz
const TG_REFINE_ABOVE_M = 60;

/*
 * ═══════════════════════════════════════════════════════════
 * KUTIŞ ÇEGARALARI — "Aniqlanmoqda..." abadiy qotib qolmasin
 * ═══════════════════════════════════════════════════════════
 * AVVAL: Telegram LocationManager (`init`, `getLocation`) va geokoder `fetch` HEÇ QANDAY
 * çegarasiz kutilardi. Qişloqdagi sust/uzilib turadigan internetda yoki Telegram ruxsat
 * oynasiga javob bermaganda callback umuman çaqirilmasdi — `await` abadiy turib, tugma
 * "Aniqlanmoqda..." bŏlib qolardi va mijoz heç narsa qila olmasdi.
 *
 * Endi har bosqiçniñ ŏz çegarasi bor; çegara tugasa keyiñi usulga ŏtiladi yoki aniq
 * sabab bilan xato beriladi (LocationError.code). Testda kiçik qiymat qŏyiş mumkin.
 */
export const LOC = {
  telegramMs: 8000,        // Telegram init / getLocation (ruxsat sŏralgan bŏlsa)
  telegramPromptMs: 30000, // birinçi marta: Telegram ruxsat oynasi — ŏqib, bosişga vaqt kerak
  browserMs: 15000,        // brauzer GPS (sovuq GPS qişloqda 10–40 s olişi mumkin)
  geocodeMs: 6000,         // koordinata → manzil (har bir xizmat uçun)
};

/**
 * Joylaşuv xatosi. `code`:
 *   unsupported — qurilma/brauzer joylaşuvni bilmaydi;
 *   denied      — ruxsat berilmagan (Telegram yoki telefon sozlamasida ŏçiq);
 *   timeout     — vaqt içida signal topilmadi (GPS sovuq, yopiq joy, qişloqda tarmoq yŏq);
 *   unavailable — qurilma joylaşuvni bera olmadi (joylashuv xizmati/GPS ŏçiq).
 */
export class LocationError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'LocationError';
    this.code = code;
  }
}

/** Promise ni `ms` dan keyin `fallback` bilan tugatadi (asl promise keyin tugasa — e'tiborsiz). */
export function withTimeout(promise, ms, fallback = null) {
  let timer;
  const timeout = new Promise((resolve) => { timer = setTimeout(() => resolve(fallback), ms); });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/** Koordinata haqiqiymi (0,0 va çegaradan taşqari qiymatlar rad). */
function validCoords(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng)
    && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
    && !(lat === 0 && lng === 0);
}

/**
 * Telegram LocationManager (Bot API 8.0+) orqali.
 * @returns {{ pos: {lat,lng,accuracy}|null, denied: boolean }}
 *   denied — ruxsat sŏralgan, lekin berilmagan (foydalanuvchi sozlamadan yoqişi kerak).
 */
export async function telegramPosition() {
  const lm = getTelegram()?.LocationManager;
  if (!lm) return { pos: null, denied: false };
  try {
    if (!lm.isInited) {
      // init javob bermasa Telegram LocationManager işlamayapti — darhol brauzerga ŏtamiz (ikki marta kutmaymiz)
      const inited = await withTimeout(new Promise((resolve) => lm.init(() => resolve(true))), LOC.telegramMs, false);
      if (!inited) return { pos: null, denied: false };
    }
    if (!lm.isLocationAvailable) return { pos: null, denied: false };
    // Hali sŏralmagan bŏlsa Telegram ruxsat oynasini kŏrsatadi — foydalanuvçiga vaqt beramiz
    const budget = lm.isAccessRequested ? LOC.telegramMs : LOC.telegramPromptMs;
    const d = await withTimeout(new Promise((resolve) => lm.getLocation(resolve)), budget, null);
    if (!d || !validCoords(d.latitude, d.longitude)) {
      return { pos: null, denied: Boolean(lm.isAccessRequested && lm.isAccessGranted === false) };
    }
    return {
      pos: {
        lat: d.latitude,
        lng: d.longitude,
        // Telegram aniqlikni bermasa — noma'lum deb hisoblaymiz
        accuracy: Number.isFinite(d.horizontal_accuracy) ? d.horizontal_accuracy : null,
      },
      denied: false,
    };
  } catch {
    return { pos: null, denied: false };
  }
}

/** Telegram'niñ joylaşuv sozlamalarini oçadi (ruxsat rad etilgan bŏlsa). */
export function canOpenLocationSettings() {
  return typeof getTelegram()?.LocationManager?.openSettings === 'function';
}
export function openLocationSettings() {
  if (!canOpenLocationSettings()) return false;
  try { getTelegram().LocationManager.openSettings(); return true; } catch { return false; }
}

/**
 * Capacitor orqali Android/iOS qurilmasiniñ joylaşuvini olish.
 * Runtime permission sŏraladi va ruxsat berilmasa aniq xato qaytariladi.
 */
async function nativePosition() {
  let permissions;

  try {
    permissions = await Geolocation.checkPermissions();

    if (
      permissions.location !== 'granted' &&
      permissions.coarseLocation !== 'granted'
    ) {
      permissions = await Geolocation.requestPermissions();
    }
  } catch (error) {
    throw new LocationError(
      'denied',
      'Joylaşuv ruxsatini oliş muvaffaqiyatsiz tugadi'
    );
  }

  if (
    permissions.location !== 'granted' &&
    permissions.coarseLocation !== 'granted'
  ) {
    throw new LocationError(
      'denied',
      'Joylashuvga ruxsat berilmadi. Telefon sozlamalaridan ruxsat bering.'
    );
  }

  let timer;

  try {
    const position = await Promise.race([
      Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: LOC.browserMs,
        maximumAge: 30000,
      }),

      new Promise((_, reject) => {
        timer = setTimeout(() => {
          reject(
            new LocationError(
              'timeout',
              'GPS joylaşuvini aniqlaş uçun vaqt tugadi'
            )
          );
        }, LOC.browserMs + 2000);
      }),
    ]);

    const lat = position.coords.latitude;
    const lng = position.coords.longitude;
    const accuracy = position.coords.accuracy;

    if (!validCoords(lat, lng)) {
      throw new LocationError(
        'unavailable',
        'Qurilma notŏğri koordinatalarni qaytardi'
      );
    }

    return { lat, lng, accuracy };
  } catch (error) {
    if (error instanceof LocationError) {
      throw error;
    }

    const message = String(error?.message || '').toLowerCase();

    if (
      message.includes('permission') ||
      message.includes('denied')
    ) {
      throw new LocationError(
        'denied',
        'Joylaşuvga ruxsat berilmadi'
      );
    }

    if (
      message.includes('timeout') ||
      message.includes('timed out')
    ) {
      throw new LocationError(
        'timeout',
        'GPS joylaşuvini aniqlaş uçun vaqt tugadi'
      );
    }

    throw new LocationError(
      'unavailable',
      'Qurilma joylaşuvini aniqlab bŏlmadi'
    );
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Brauzer geolokatsiyasi — bir neça ŏlçovdan EÑ ANIQINI tanlaydi.
 *
 * watchPosition işlatiladi, getCurrentPosition emas: u birinçi
 * (odatda tarmoq bŏyiça, noaniq) natijada tŏxtamaydi va GPS
 * qulflanişini kutadi.
 *
 * Vaqt tugaganda EÑ YAXŞI oliñan natija qaytadi (noaniq bŏlsa ham — çaqiruvçi xaritada
 * tasdiqlatadi); heç narsa bŏlmasa — sababi bilan LocationError.
 */
function browserPosition(signal) {
  // Android/iOS ilovasida Capacitor geolokatsiyasidan foydalanamiz.
  if (Capacitor.isNativePlatform()) {
    return nativePosition();
  }

  // Web va brauzerda mavjud geolokatsiya usuli saqlanadi.
  if (!navigator.geolocation) {
    return Promise.reject(
      new LocationError(
        'unsupported',
        'Qurilma joylaşuvni qŏllab-quvvatlamaydi'
      )
    );
  }

  return new Promise((resolve, reject) => {
    let best = null;
    let watchId = null;
    let timer = null;
    let done = false;

    const finish = (error) => {
      if (done) return;
      done = true;
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
      if (timer) clearTimeout(timer);

      if (best) {
        resolve({
          lat: best.coords.latitude,
          lng: best.coords.longitude,
          accuracy: best.coords.accuracy,
        });
      } else {
        reject(error || new LocationError('timeout', 'Joylaşuv aniqlanmadi (vaqt tugadi)'));
      }
    };

    // Ixtiyoriy bekor qiliş (lib/gpsSource.js): oyna yopilganda GPS kuzatuvi 15 s davom etmasin (batareya)
    if (signal) {
      if (signal.aborted) { finish(new LocationError('timeout', 'Bekor qilindi')); return; }
      signal.addEventListener('abort', () => finish(new LocationError('timeout', 'Bekor qilindi')), { once: true });
    }
    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        if (!validCoords(latitude, longitude)) return;
        if (!best || accuracy < best.coords.accuracy) best = pos;
        if (accuracy <= GOOD_ENOUGH_M) finish();
      },
      (err) => {
        /*
         * Yaxşi natija allaqaçon bŏlsa — XATONI e'tiborsiz
         * qoldirib, ŏşani qaytaramiz. Faqat ruxsat berilmagan
         * holatda darhol tŏxtaymiz.
         */
        if (err.code === 1) {
          finish(new LocationError('denied', 'Joylaşuvga ruxsat berilmadi'));
          return;
        }
        if (best) { finish(); return; }
        if (err.code === 3) finish(new LocationError('timeout', 'Joylaşuv aniqlanmadi (vaqt tugadi)'));
        else finish(new LocationError('unavailable', 'Joylaşuvni olişda xato'));
      },
      /*
       * maximumAge 30 s: yaqinda (masalan xarita ilovasi) oliñan joy qabul qilinadi — qişloqda
       * sovuq GPS 10–40 s olişi mumkin, tayyor joy bŏlsa kutib ŏtirmaymiz. Aniqligi baribir
       * tekşiriladi (isPrecise); noaniq bŏlsa mijoz xaritada tasdiqlaydi.
       */
      { enableHighAccuracy: true, timeout: LOC.browserMs + 5000, maximumAge: 30000 },
    );

    timer = setTimeout(() => finish(), LOC.browserMs);
  });
}

export async function getCurrentPosition(opts = {}) {
  const pos = await getCurrentPositionRaw(opts);
  rememberFix(pos);
  return pos;
}

async function getCurrentPositionRaw({ signal } = {}) {
  const { pos: tg, denied } = await telegramPosition();

  // Telegram yetarlicha aniq natija berdi
  if (tg && tg.accuracy !== null && tg.accuracy <= TG_REFINE_ABOVE_M) return tg;

  /*
   * Telegram natijasi taxminiy yoki aniqligi noma'lum —
   * brauzer GPS'i bilan aniqlaştiramiz va ikkisidan
   * ANIQROĞINI olamiz. Brauzer işlamasa Telegram natijasi
   * baribir qaytadi (hech bŏlmasa taxminiy joy).
   */
  try {
    const br = await browserPosition(signal);
    if (!tg) return br;
    const tgAcc = tg.accuracy ?? Infinity;
    return br.accuracy < tgAcc ? br : tg;
  } catch (e) {
    if (tg) return tg;
    /*
     * Telegram ruxsat sŏralgan-u berilmagan bŏlsa, brauzerdagi "vaqt tugadi" / "xato" niñ
     * haqiqiy sababi ham şu — foydalanuvçiga tŏğri yŏl-yŏriq kŏrsatamiz.
     */
    if (denied && (e.code === 'timeout' || e.code === 'unavailable')) {
      throw new LocationError('denied', 'Joylaşuvga ruxsat berilmadi');
    }
    throw e;
  }
}

/**
 * Natija aniq deb hisoblanadimi.
 * Undan yomon bŏlsa mijozdan xaritada tasdiqlaş sŏraladi.
 */
/**
 * YAÑI (har bir) ŏlçovlar OQIMI — takroriy ŏlçov va barqarorlaşni kutiş uçun (lib/gpsSource.js).
 * `getCurrentPosition()` maximumAge: 30000 bilan ESKI (keshdagi) nuqtani qaytarişi mumkin, şuniñ uçun uni
 * takror çaqiriş mustaqil ŏlçov bermaydi. Bu yerda maximumAge: 0 — har bir javob haqiqatan yangi.
 * Qaytaradi: tŏxtatiş funksiyasi yoki null (qurilma oqimni qŏllamaydi). Mavjud kodga TEGMAYDI.
 */
export function watchFixes(onFix, onError) {
  const emit = (coords, ts) => {
    if (!coords || !validCoords(coords.latitude, coords.longitude)) return;
    rememberFix({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy });
    onFix({ lat: coords.latitude, lng: coords.longitude, accuracy: Number.isFinite(coords.accuracy) ? coords.accuracy : null, ts: ts || Date.now() });
  };
  if (Capacitor.isNativePlatform()) {
    let id = null;
    let stopped = false;
    Geolocation.watchPosition(
      { enableHighAccuracy: true, timeout: LOC.browserMs, maximumAge: 0 },
      (pos, err) => {
        if (stopped) return;
        if (err || !pos) { onError?.(err); return; }
        emit(pos.coords, pos.timestamp);
      },
    ).then((cid) => { if (stopped) Geolocation.clearWatch({ id: cid }).catch(() => {}); else id = cid; })
      .catch((e) => onError?.(e));
    return () => { stopped = true; if (id !== null) Geolocation.clearWatch({ id }).catch(() => {}); };
  }
  if (!navigator.geolocation) return null;
  const wid = navigator.geolocation.watchPosition(
    (pos) => emit(pos.coords, pos.timestamp),
    (err) => onError?.(err),
    { enableHighAccuracy: true, maximumAge: 0, timeout: LOC.browserMs + 5000 },
  );
  return () => navigator.geolocation.clearWatch(wid);
}

export const PRECISE_LOCATION_M = 80;
export function isPrecise(pos) {
  return Number.isFinite(pos?.accuracy) && pos.accuracy <= PRECISE_LOCATION_M;
}

/**
 * fetch + kutiş chegarasi. Çaqiruvçiniñ `signal` i (masalan yañi qidiruv eskisini bekor
 * qilganda) bilan birlaştiriladi: u bekor qilsa AbortError taşlanadi, çegara tugasa — oddiy
 * xato (chaqiruvchi zaxira yŏliga ŏtadi).
 */
async function fetchJson(url, signal) {
  const ctrl = new AbortController();
  const onAbort = () => ctrl.abort();
  if (signal) {
    if (signal.aborted) ctrl.abort();
    else signal.addEventListener('abort', onAbort, { once: true });
  }
  const timer = setTimeout(() => ctrl.abort(), LOC.geocodeMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { 'Accept': 'application/json' } });
    if (!res.ok) throw new Error('geocode');
    return await res.json();
  } catch (e) {
    // Faqat ÇAQIRUVÇI bekor qilgan bŏlsagina AbortError; ŏz çegaramiz tugagani — oddiy xato
    if (e.name === 'AbortError' && !signal?.aborted) throw new Error('geocode-timeout');
    throw e;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

// 2) Koordinatani manzilга aylantirish (reverse geocoding)
// Nominatim (OpenStreetMap) — bepul, kalit talab qilmaydi.
export async function reverseGeocode(lat, lng, signal) {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=uz`;
  try {
    return formatAddress(await fetchJson(url, signal));
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    // Xato / çegara tugasa koordinata kŏrsatamiz (mijoz qotib qolmaydi)
    return { street: `${lat.toFixed(5)}, ${lng.toFixed(5)}`, city: '', full: `${lat.toFixed(5)}, ${lng.toFixed(5)}` };
  }
}

// 3) Manzil qidiriş (matn bŏyiça)
export async function searchAddress(query, signal) {
  if (!query || query.trim().length < 3) return [];
  // Ŏzbekiston bilan çeklaymiz (aniqroq natija)
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(query)}&countrycodes=uz&limit=8&accept-language=uz`;
  try {
    const list = await fetchJson(url, signal);
    return list.map((item) => ({
      lat: Number(item.lat),
      lng: Number(item.lon),
      ...formatAddress(item),
    }));
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    return [];
  }
}

/**
 * Koordinatadan manzil — Yandex Geocoder orqali (server proksi).
 *
 * Nominatim'дан farqi: Ŏzbekiston manzillarini ança aniqroq
 * biladi (kŏcha-uy darajasida). Karta orqali tanlaşda şu
 * ishlatiladi. Xato bŏlsa Nominatim'ga ŏtiladi — xarita
 * baribir işlaşda davom etadi.
 */
export async function reverseGeocodeViaYandex(lat, lng) {
  try {
    // Server proksi ham sust tarmoqda osilib qolmasin — çegara tugasa Nominatim'ga ŏtamiz
    const res = await withTimeout(api.reverseGeocodeYandex(lat, lng), LOC.geocodeMs, null);
    if (res?.address) return formatYandexAddress(res.address);
  } catch { /* Nominatim'ga ŏtamiz */ }
  return reverseGeocode(lat, lng);
}

/**
 * Yandex "Toşkent şahri, Çilonzor tumani, kŏça, 5" kabi
 * bitta qatorni bizniñ { street, city, full } şakliga bŏladi.
 */
function formatYandexAddress(text) {
  const parts = text.split(',').map((p) => p.trim()).filter(Boolean);
  // Odatda oxirgi bŏlak eñ aniq (kŏcha/uy), birinçisi şahar
  const street = parts.length > 1 ? parts[parts.length - 1] : text;
  const city = parts.find((p) => /shahri|shahar|tuman|viloyat/i.test(p)) || parts[0] || '';
  return { street, city: city === street ? '' : city, full: text };
}

// Nominatim javobини chiroyли manzilga aylantirish
function formatAddress(data) {
  const a = data.address || {};
  const street = [a.road, a.house_number].filter(Boolean).join(', ')
    || a.neighbourhood || a.suburb || a.village || a.town || data.name || '';
  const city = a.city || a.town || a.village || a.state || '';
  const full = [street, city].filter(Boolean).join(', ') || data.display_name || '';
  return { street: street || full, city, full };
}
