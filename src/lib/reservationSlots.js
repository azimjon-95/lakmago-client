/**
 * Bron uçun bŏş vaqtlar.
 *
 * Vaqtlar restoran iş vaqtidan hosil qilinadi — avval rŏyxat
 * qattiq yozilgan edi (18:00–20:30) va restoran soat 10 da
 * oçilsa ham kunduzgi vaqtga bron qilib bŏlmasdi.
 *
 * Mantiq toza funksiya: UI'dan mustaqil, tekşiriş oson.
 *
 * MUHIM: "hozir neça soat/kun" — doim TOŞKENT vaqtida
 * hisoblanadi (lib/tashkentTime.js), foydalanuvçiniñ ŏz
 * qurilmasi qaysi vaqt mintaqasida bŏlişidan qat'i nazar.
 * Aks holda masalan Moskvadan kirgan mijoz uçun buguñi
 * bŏş vaqtlar notŏğri hisoblanardi (2 soat farq bilan).
 */
import { tashkentMinutesOfDay, isSameTashkentDay } from './tashkentTime';

const DEFAULT_OPEN = '10:00';
const DEFAULT_CLOSE = '22:00';

/** "HH:MM" → daqiqa. Notŏğri bŏlsa null. */
function toMinutes(hhmm) {
  const m = String(hhmm ?? '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

/** Daqiqa → "HH:MM" (sutkadan oshsa aylanadi). */
function toLabel(mins) {
  const m = ((mins % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/**
 * Tanlañan sana uçun bŏş vaqtlar rŏyxati.
 *
 * @param restaurant  openTime / closeTime bŏlgan obyekt
 * @param date        tanlañan sana (Date)
 * @param opts.stepMin   qadam, daqiqada (30)
 * @param opts.leadMin   hozirdan keyiñi eñ yaqin vaqt (45 daq)
 * @param opts.lastMin   yopilişdan neça daqiqa oldin tŏxtaydi (60)
 * @returns ["18:00", "18:30", ...]
 */
export function buildSlots(restaurant, date, opts = {}) {
  const { stepMin = 30, leadMin = 45, lastMin = 60, now = new Date() } = opts;

  const open = toMinutes(restaurant?.openTime) ?? toMinutes(DEFAULT_OPEN);
  let close = toMinutes(restaurant?.closeTime) ?? toMinutes(DEFAULT_CLOSE);

  // Yarim tundan oshadigan ish vaqti: 10:00–02:00
  if (close <= open) close += 1440;

  // Oxirgi bron yopilişdan oldinroq tugaydi — mijoz ŏtirib
  // ulgurişi kerak
  const lastStart = close - lastMin;

  // Buguñi kun bŏlsa ŏtib ketgan vaqtlar çiqmaydi
  const todaySelected = isSameTashkentDay(date, now);
  const earliest = todaySelected
    ? Math.max(open, tashkentMinutesOfDay(now) + leadMin)
    : open;

  // Qadamga yaxlitlash: 19:07 + 45 = 19:52 → 20:00
  const first = Math.ceil(earliest / stepMin) * stepMin;

  const out = [];
  for (let m = first; m <= lastStart; m += stepMin) out.push(toLabel(m));
  return out;
}

/** Rŏyxatdagi eñ yaqin bŏş vaqt (yŏq bŏlsa null). */
export function firstSlot(slots) {
  return slots.length > 0 ? slots[0] : null;
}

/** Tanlañan vaqt hali ham mavjudmi; bŏlmasa eñ yaqinini beradi. */
export function keepOrReset(time, slots) {
  if (time && slots.includes(time)) return time;
  return firstSlot(slots);
}
