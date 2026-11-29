import { tashkentParts } from './tashkentTime';

// Narx yŏq/yaroqsiz (undefined, null, matn) bŏlsa — 0 kŏrsatiladi, sahifa yiqilmaydi
const safeSom = (value) => {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? n : 0;
};

export function formatSom(value) {
  return safeSom(value).toLocaleString('ru-RU').replace(/,/g, ' ') + " sŏm";
}

export function formatSomShort(value) {
  return safeSom(value).toLocaleString('ru-RU').replace(/,/g, ' ');
}

export function buildOptionKey(dishId, optionIds) {
  return `${dishId}__${optionIds.sort().join('-')}`;
}

/* ═══════════════════════════════════════════
   Sana — ŏzbekça

   toLocaleDateString('uz') brauzerlarda işonçsiz: ba'zilari
   "M08 9" kabi çiqaradi (ICU ma'lumotlari tŏliq emas).
   Şuniñ uçun qŏlda formatlaymiz.
   ═══════════════════════════════════════════ */
const UZ_MONTHS = [
  'yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun',
  'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr',
];

const UZ_WEEKDAYS = ['Yak', 'Duş', 'Seş', 'Çor', 'Pay', 'Jum', 'Şa'];

/** "9-avgust" — doim Toşkent kalendar kuni (qurilma vaqt
    mintaqasidan qat'i nazar) — yarim tuña yaqin paytlarda
    boşqa mamlakatdan kirgan foydalanuvçiga notŏğri sana
    kŏrsatilib qolmasligi uchun. */
export function formatUzDate(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  const { day, month } = tashkentParts(d);
  return `${day}-${UZ_MONTHS[month - 1]}`;
}

/** "9-avgust, 20:00" — doim Toshkent vaqtida. */
export function formatUzDateTime(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  const { hour, minute } = tashkentParts(d);
  const hh = String(hour).padStart(2, '0');
  const mm = String(minute).padStart(2, '0');
  return `${formatUzDate(d)}, ${hh}:${mm}`;
}

/** Hafta kunining qisqa nomi: "Dush" */
export function uzWeekday(date) {
  const d = date instanceof Date ? date : new Date(date);
  return UZ_WEEKDAYS[d.getDay()] ?? '';
}
