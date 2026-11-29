/**
 * Ŏzbekiston (Toshkent) vaqti — QURILMA vaqtidan MUSTAQIL.
 *
 * Nima uçun kerak: restoran iş vaqti, bron slotlari va h.k.
 * doim Toşkent vaqtiga boğliq. Agar `new Date().getHours()`
 * kabi qurilmaniñ ŎZ (mahalliy) vaqtidan foydalanilsa,
 * boşqa mamlakatdan kirgan foydalanuvçi uçun notŏğri
 * natija çiqadi — masalan Toşkentda 23:51 bŏlsa-yu, Moskva
 * (UTC+3) dan kirgan foydalanuvçi hali 21:51 kŏrib, restoran
 * "oçiq" bŏlib qolaveradi.
 *
 * Intl.DateTimeFormat orqali — taşqi kutubxonasiz, har doim
 * tŏğri (Ŏzbekiston DST qŏllamaydi, doim UTC+5; IANA nomi
 * orqali hisoblañani uçun kelajakda ŏzgarsa ham işlayveradi).
 */

const TZ = 'Asia/Tashkent';

const partsFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: TZ,
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit',
  hour12: false,
});

/** Berilgan lahzaning Toshkentdagi taqvim/soat qismlari. */
export function tashkentParts(date = new Date()) {
  const parts = partsFormatter.formatToParts(date);
  const get = (type) => Number(parts.find((p) => p.type === type)?.value);
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour') % 24, // ba'zi brauzerlarda "24:00" qaytişi mumkin
    minute: get('minute'),
    second: get('second'),
  };
}

/** Toşkent vaqtida kun boşidan neça daqiqa ŏtgani (0–1439). */
export function tashkentMinutesOfDay(date = new Date()) {
  const p = tashkentParts(date);
  return p.hour * 60 + p.minute;
}

/** Ikki lahza Toshkentda bir xil kalendar kunidami. */
export function isSameTashkentDay(a, b) {
  const pa = tashkentParts(a);
  const pb = tashkentParts(b);
  return pa.year === pb.year && pa.month === pb.month && pa.day === pb.day;
}

/**
 * "Bugun" ni Toşkent bŏyiça JS Date obyektiga aylantiradi.
 *
 * Muhim: natija LOKAL konstruktor bilan yaratiladi (vaqti
 * mahalliy yarim tun), lekin Y/O/K raqamlari TOŞKENT
 * kalendaridan oliñan — şuniñ uçun getFullYear()/getMonth()/
 * getDate() kabi mahalliy ŏquvçilar bilan ŏqilganda ham
 * tŏğri Toşkent kunini beradi. Sana tanlagiç ("Bugun, Ertaga
 * ...") şu asosda quriladi.
 */
export function tashkentTodayAsLocalDate(now = new Date()) {
  const p = tashkentParts(now);
  return new Date(p.year, p.month - 1, p.day);
}
