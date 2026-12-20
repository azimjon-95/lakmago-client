import { useState, useEffect, useCallback, useMemo, useSyncExternalStore } from 'react';
import {
  isOpenNow, workHoursLabel, nextOpenLabel, isOffToday, workDaysLabel, offDaysLabel,
} from '@/lib/workHours';
import { api } from '@/api';

/**
 * Ish vaqti nazorati — YAGONA manba.
 *
 * Muammolar va yechimlar:
 *
 * 1. Client soati noto'g'ri bo'lishi mumkin → server bilan
 *    farqni bir marta o'lchaymiz va shu tuzatish bilan ishlaymiz.
 *
 * 2. Ish vaqti tugaganda sahifa o'zi yangilanishi kerak →
 *    daqiqada bir marta tekshiramiz. API so'rov YUBORILMAYDI,
 *    faqat mahalliy hisob.
 *
 * 3. Har komponent o'z taymerini yaratsa resurs isrof bo'ladi →
 *    bitta umumiy taymer, barcha komponentlar unga obuna.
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

/** Server bilan farqni bir marta o'lchaymiz. */
async function syncTime() {
  if (offsetLoaded) return;
  offsetLoaded = true;
  try {
    const t0 = Date.now();
    const { now } = await api.getServerTime();
    // Tarmoq kechikishining yarmini hisobga olamiz
    const latency = (Date.now() - t0) / 2;
    const offset = Number(now) + latency - Date.now();
    // Server vaqti kelmasa/yaroqsiz bo'lsa (NaN) — client soatiga tayanamiz; aks holda sana yaroqsiz bo'lib Intl yiqiladi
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
    // Keyingi daqiqa boshigacha qancha qolgan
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

/* ═══ SEKUNDLIK TIK (yopilish taymeri uchun) ═══
 * Faqat kamida bitta obunachi bo'lganda ishlaydi (ya'ni ekranda "Yopilishiga MM:SS" bor), server vaqtining
 * sekund chegarasiga tekislangan — barcha taymerlar bir vaqtda, bitta umumiy setTimeout bilan yangilanadi. */
const secListeners = new Set();
let secTimer = null;
function scheduleSecond() {
  const ms = 1000 - serverNow().getMilliseconds();
  secTimer = setTimeout(() => {
    secTimer = null;
    secListeners.forEach((fn) => fn());
    if (secListeners.size > 0) scheduleSecond();
  }, Math.max(20, ms));
}
function subscribeSecond(fn) {
  secListeners.add(fn);
  syncTime();
  if (!secTimer) scheduleSecond();
  return () => {
    secListeners.delete(fn);
    if (secListeners.size === 0 && secTimer) { clearTimeout(secTimer); secTimer = null; }
  };
}
const getSecondSnapshot = () => Math.floor((Date.now() + serverOffset) / 1000);

/** Komponentni har daqiqada (yoki everySecond bo'lsa har sekundda) qayta chizdiradi. */
export function useClockTick(everySecond = false) {
  return useSyncExternalStore(
    everySecond ? subscribeSecond : subscribe,
    everySecond ? getSecondSnapshot : getSnapshot,
    everySecond ? getSecondSnapshot : getSnapshot,
  );
}

// Har daqiqada o'zgaradigan "snapshot" — daqiqa raqami
function getSnapshot() {
  return Math.floor((Date.now() + serverOffset) / 60000);
}

/**
 * Restoran hozir ochiqmi.
 * Daqiqa o'tganda avtomatik qayta hisoblanadi.
 *
 * @param {object} source - restoran yoki taom (restaurantOpenTime bilan)
 */
export function useOpenStatus(source) {
  // Daqiqa o'zgarganda komponent qayta render bo'ladi
  useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  // Taom bo'lsa restaurantOpenTime, restoran bo'lsa openTime
  const hours = {
    openTime: source?.openTime ?? source?.restaurantOpenTime ?? '',
    closeTime: source?.closeTime ?? source?.restaurantCloseTime ?? '',
    // Ish kunlari — restoran: workingDays, taom: restaurantWorkingDays
    workingDays: source?.workingDays ?? source?.restaurantWorkingDays,
  };

  const now = serverNow();
  const localIsOpen = isOpenNow(hours, now);

  /*
   * Server /restaurants javobida tayyor `isOpen` maydonini
   * beradi (services/restaurantTime.js orqali) — bu ish
   * kunlari (workingDays) va restoranning o'z vaqt mintaqasini
   * ham hisobga oladi, mijozdagi soddaroq hisob esa faqat
   * soat/daqiqani biladi.
   *
   * Shuning uchun: server aniq "YOPIQ" (false) desa — DARHOL
   * shunga ishonamiz (masalan bugun dam olish kuni bo'lishi
   * mumkin, buni mijoz bilmaydi). Server "OCHIQ" desa yoki
   * umuman bermagan bo'lsa (eski keshlangan ma'lumot) — mijoz
   * o'zi har daqiqada jonli hisoblagan natijasiga tayanamiz,
   * shunda soat aynan yopilish daqiqasida ham darhol yangilanadi
   * (server javobini qayta so'ramasdan).
   */
  /*
   * QO'LDA YOPILGAN (Lokma admini yopgan) restoran — jadvalga
   * bog'liq emas: soat/kun/"ertaga ochiladi" ko'rsatilmaydi,
   * "Bugun ishlamaydi" EMAS, oddiygina "Yopiq" (+ qisqa sabab).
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
    manualClosed,        // admin qo'lda yopgan
    closedReason,        // qisqa sabab ('' bo'lishi mumkin)
    /*
     * ClosedAlert uchun tayyor ma'lumot — chaqiruvchilar
     * `showClosed({ name, ...alertInfo })` qiladi, shunda
     * yangi maydon qo'shilsa har joyni qayta yozish shart emas.
     */
    alertInfo: {
      hoursLabel, nextOpen, offToday, daysLabel, offDaysLabel: offLabel,
      manualClosed, closedReason,
    },
  };
}

/**
 * Yopiq restoran taomlarini ro'yxatdan chiqaradi.
 * Daqiqa o'tganda avtomatik qayta filtrlanadi.
 */
export function useOpenDishes(dishes) {
  useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  const now = serverNow();
  return (dishes || []).filter((d) => isDishOpen(d, now));
}

/**
 * Taomning restorani hozir ochiqmi.
 * Ish vaqti ko'rsatilmagan bo'lsa — doim ochiq.
 */
export function isDishOpen(dish, now = serverNow()) {
  // Admin qo'lda yopgan restoran — jadvalga qaramasdan yopiq
  if (dish?.restaurantClosed === true || dish?.restaurant?.manualClosed === true) return false;
  const open = dish?.restaurantOpenTime || dish?.restaurant?.openTime;
  const close = dish?.restaurantCloseTime || dish?.restaurant?.closeTime;
  // Ish kunlari (dam olish kunida taom ham savatga olinmaydi)
  const workingDays = dish?.restaurantWorkingDays ?? dish?.restaurant?.workingDays;
  return isOpenNow({ openTime: open || '', closeTime: close || '', workingDays }, now);
}

/** Taomning restorani bugun umuman ishlamaydimi (dam olish kuni). */
export function isDishOffToday(dish, now = serverNow()) {
  const workingDays = dish?.restaurantWorkingDays ?? dish?.restaurant?.workingDays;
  return isOffToday({ workingDays }, now);
}

/**
 * Taomlarni OCHIQ va YOPIQ restoranlarnikiga ajratadi.
 *
 * useOpenDishes'dan FARQI: yopiq restoran taomlari tashlab
 * yuborilmaydi. Mijoz kategoriya tanlaganda bor taomlarning
 * HAMMASINI ko'rishi kerak — yopiq restoran taomi ro'yxat
 * oxirida, "Hozir yopiq" belgisi bilan chiqadi, savatga
 * qo'shishga urinilsa ClosedAlert ko'rsatiladi.
 *
 * Daqiqa o'tganda avtomatik qayta hisoblanadi; natija daqiqa
 * ichida barqaror (memo) — kartalar keraksiz qayta chizilmaydi.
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
    // `minute` — daqiqa almashganda qayta hisoblash uchun
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dishes, minute]);
}

/**
 * "Restoran yopiq" ogohlantirishini boshqaradi.
 * Bir joyda saqlanadi — har komponent o'zi yaratmasin.
 */
export function useClosedAlert() {
  const [closedInfo, setClosedInfo] = useState(null);

  const showClosed = useCallback((info) => {
    setClosedInfo(info || {});
  }, []);

  const hideClosed = useCallback(() => setClosedInfo(null), []);

  // Escape bilan yopish
  useEffect(() => {
    if (!closedInfo) return;
    const onKey = (e) => e.key === 'Escape' && hideClosed();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [closedInfo, hideClosed]);

  return { closedInfo, showClosed, hideClosed };
}
