import { useState, useEffect, useCallback, useMemo, useSyncExternalStore } from 'react';
import {
  isOpenNow, workHoursLabel, nextOpenLabel, isOffToday, workDaysLabel, offDaysLabel,
} from '@/lib/workHours';
import { api } from '@/api';

/**
 * Iş vaqti nazorati — YAGONA manba.
 *
 * Muammolar va yeçimlar:
 *
 * 1. Client soati notŏğri bŏlişi mumkin → server bilan
 *    farqni bir marta ŏlçaymiz va şu tuzatiş bilan ishlaymiz.
 *
 * 2. Iş vaqti tugaganda sahifa ŏzi yañilanişi kerak →
 *    daqiqada bir marta tekshiramiz. API sŏrov YUBORILMAYDI,
 *    faqat mahalliy hisob.
 *
 * 3. Har komponent ŏz taymerini yaratsa resurs isrof bŏladi →
 *    bitta umumiy taymer, barça komponentlar uña obuna.
 */

// ===== Umumiy holat =====
let serverOffset = 0;        // server_vaqti − client_vaqti (ms)
let offsetLoaded = false;
let tickListeners = new Set();
let timerId = null;

/** Hozirgi vaqt — server bilan tuzatilgan. */
export function serverNow() {
  return new Date(Date.now() + serverOffset);
}

/** Server bilan farqni bir marta ŏlchaymiz. */
async function syncTime() {
  if (offsetLoaded) return;
  offsetLoaded = true;
  try {
    const t0 = Date.now();
    const { now } = await api.getServerTime();
    // Tarmoq kechikishining yarmini hisobga olamiz
    const latency = (Date.now() - t0) / 2;
    const offset = Number(now) + latency - Date.now();
    // Server vaqti kelmasa/yaroqsiz bŏlsa (NaN) — client soatiga tayanamiz; aks holda sana yaroqsiz bŏlib Intl yiqiladi
    serverOffset = Number.isFinite(offset) ? offset : 0;
  } catch {
    serverOffset = 0; // Server javob bermasa client soatiga tayanamiz
  }
  notify();
}

function notify() {
  tickListeners.forEach((fn) => fn());
}

/** Daqiqa boshida ishga tushadigan taymer. */
function startTimer() {
  if (timerId) return;

  const schedule = () => {
    const now = serverNow();
    // Keyiñi daqiqa boşigaça qança qolgan
    const msToNextMinute = (60 - now.getSeconds()) * 1000 - now.getMilliseconds();
    timerId = setTimeout(() => {
      notify();
      timerId = null;
      if (tickListeners.size > 0) schedule();
    }, Math.max(1000, msToNextMinute));
  };
  schedule();
}

function subscribe(fn) {
  tickListeners.add(fn);
  syncTime();
  startTimer();

  return () => {
    tickListeners.delete(fn);
    if (tickListeners.size === 0 && timerId) {
      clearTimeout(timerId);
      timerId = null;
    }
  };
}

// Har daqiqada ŏzgaradigan "snapshot" — daqiqa raqami
function getSnapshot() {
  return Math.floor((Date.now() + serverOffset) / 60000);
}

/**
 * Restoran hozir ochiqmi.
 * Daqiqa ŏtganda avtomatik qayta hisoblanadi.
 *
 * @param {object} source - restoran yoki taom (restaurantOpenTime bilan)
 */
export function useOpenStatus(source) {
  // Daqiqa ŏzgarganda komponent qayta render bŏladi
  useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  // Taom bŏlsa restaurantOpenTime, restoran bŏlsa openTime
  const hours = {
    openTime: source?.openTime ?? source?.restaurantOpenTime ?? '',
    closeTime: source?.closeTime ?? source?.restaurantCloseTime ?? '',
    // Iş kunlari — restoran: workingDays, taom: restaurantWorkingDays
    workingDays: source?.workingDays ?? source?.restaurantWorkingDays,
  };

  const now = serverNow();
  const localIsOpen = isOpenNow(hours, now);

  /*
   * Server /restaurants javobida tayyor `isOpen` maydonini
   * beradi (services/restaurantTime.js orqali) — bu iş
   * kunlari (workingDays) va restoranniñ ŏz vaqt mintaqasini
   * ham hisobga oladi, mijozdagi soddaroq hisob esa faqat
   * soat/daqiqani biladi.
   *
   * Şuniñ uçun: server aniq "YOPIQ" (false) desa — DARHOL
   * şuña işonamiz (masalan bugun dam oliş kuni bŏlişi
   * mumkin, buni mijoz bilmaydi). Server "OÇIQ" desa yoki
   * umuman bermagan bŏlsa (eski keşlañan ma'lumot) — mijoz
   * ŏzi har daqiqada jonli hisoblagan natijasiga tayanamiz,
   * şunda soat aynan yopiliş daqiqasida ham darhol yañilanadi
   * (server javobini qayta sŏramasdan).
   */
  /*
   * QŎLDA YOPILGAN (Lokma admini yopgan) restoran — jadvalga
   * boğliq emas: soat/kun/"ertaga oçiladi" kŏrsatilmaydi,
   * "Bugun işlamaydi" EMAS, oddiygina "Yopiq" (+ qisqa sabab).
   * Taomda maydon `restaurantClosed`, restoranda `manualClosed`.
   */
  const manualClosed = source?.manualClosed === true || source?.restaurantClosed === true;
  const closedReason = manualClosed
    ? String(source?.closedReason ?? source?.restaurantClosedReason ?? '').trim()
    : '';

  const isOpen = manualClosed ? false : source?.isOpen === false ? false : localIsOpen;

  const offToday = manualClosed ? false : isOffToday(hours, now);
  const hoursLabel = manualClosed ? '' : workHoursLabel(hours);
  const daysLabel = manualClosed ? null : workDaysLabel(hours);
  const offLabel = manualClosed ? null : offDaysLabel(hours);
  const nextOpen = manualClosed ? null : nextOpenLabel(hours, now);

  return {
    isOpen,
    hoursLabel,
    nextOpen,
    openTime: hours.openTime,
    closeTime: hours.closeTime,
    // Ish kunlari
    offToday,            // bugun dam olish kuni
    daysLabel,           // "Du–Ju" (har kuni ishlasa null)
    offDaysLabel: offLabel, // "Sh, Ya"
    manualClosed,        // admin qŏlda yopgan
    closedReason,        // qisqa sabab ('' bŏlişi mumkin)
    /*
     * ClosedAlert uçun tayyor ma'lumot — çaqiruvçilar
     * `showClosed({ name, ...alertInfo })` qiladi, şunda
     * yañi maydon qŏşilsa har joyni qayta yoziş şart emas.
     */
    alertInfo: {
      hoursLabel, nextOpen, offToday, daysLabel, offDaysLabel: offLabel,
      manualClosed, closedReason,
    },
  };
}

/**
 * Yopiq restoran taomlarini rŏyxatdan chiqaradi.
 * Daqiqa ŏtganda avtomatik qayta filtrlanadi.
 */
export function useOpenDishes(dishes) {
  useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  const now = serverNow();
  return (dishes || []).filter((d) => isDishOpen(d, now));
}

/**
 * Taomniñ restorani hozir ochiqmi.
 * Iş vaqti kŏrsatilmagan bŏlsa — doim ochiq.
 */
export function isDishOpen(dish, now = serverNow()) {
  // Admin qŏlda yopgan restoran — jadvalga qaramasdan yopiq
  if (dish?.restaurantClosed === true || dish?.restaurant?.manualClosed === true) return false;
  const open = dish?.restaurantOpenTime || dish?.restaurant?.openTime;
  const close = dish?.restaurantCloseTime || dish?.restaurant?.closeTime;
  // Iş kunlari (dam oliş kunida taom ham savatga olinmaydi)
  const workingDays = dish?.restaurantWorkingDays ?? dish?.restaurant?.workingDays;
  return isOpenNow({ openTime: open || '', closeTime: close || '', workingDays }, now);
}

/** Taomning restorani bugun umuman ishlamaydimi (dam olish kuni). */
export function isDishOffToday(dish, now = serverNow()) {
  const workingDays = dish?.restaurantWorkingDays ?? dish?.restaurant?.workingDays;
  return isOffToday({ workingDays }, now);
}

/**
 * Taomlarni OÇIQ va YOPIQ restoranlarnikiga ajratadi.
 *
 * useOpenDishes'dan FARQI: yopiq restoran taomlari taşlab
 * yuborilmaydi. Mijoz kategoriya tanlaganda bor taomlarniñ
 * HAMMASINI kŏrişi kerak — yopiq restoran taomi rŏyxat
 * oxirida, "Hozir yopiq" belgisi bilan çiqadi, savatga
 * qŏşişga urinilsa ClosedAlert kŏrsatiladi.
 *
 * Daqiqa ŏtganda avtomatik qayta hisoblanadi; natija daqiqa
 * içida barqaror (memo) — kartalar keraksiz qayta chizilmaydi.
 */
export function useOpenPartition(dishes) {
  const minute = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  return useMemo(() => {
    const now = serverNow();
    const open = [];
    const closed = [];
    for (const d of dishes || []) {
      (isDishOpen(d, now) ? open : closed).push(d);
    }
    const closedIds = new Set(closed.map((d) => String(d.id || d._id)));
    return { open, closed, closedIds };
    // `minute` — daqiqa almaşganda qayta hisoblaş uçun
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dishes, minute]);
}

/**
 * "Restoran yopiq" ogohlantirişini boshqaradi.
 * Bir joyda saqlanadi — har komponent ŏzi yaratmasin.
 */
export function useClosedAlert() {
  const [closedInfo, setClosedInfo] = useState(null);

  const showClosed = useCallback((info) => {
    setClosedInfo(info || {});
  }, []);

  const hideClosed = useCallback(() => setClosedInfo(null), []);

  // Escape bilan yopiş
  useEffect(() => {
    if (!closedInfo) return;
    const onKey = (e) => e.key === 'Escape' && hideClosed();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [closedInfo, hideClosed]);

  return { closedInfo, showClosed, hideClosed };
}
