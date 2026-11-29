/*
 * Reklama çastotasi uçun anonim mijoz belgisi.
 * Server çastotani foydalanuvçi ID (kirgan bŏlsa) yoki qurilma / şu belgi bŏyiça yuritadi —
 * şuniñ uçun brauzer xotirasi tozalansa ham, reklama sanoği serverda saqlanadi.
 * Belgi tasodifiy (shaxsiy ma'lumot emas) va faqat reklama sanoği uçun ishlatiladi.
 */
const KEY = 'lokma_viewer_v1';
let mem = '';

function uuid() {
  try { if (crypto?.randomUUID) return crypto.randomUUID(); } catch { /* eski brauzer */ }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}${Math.random().toString(36).slice(2, 8)}`;
}

export function viewerId() {
  if (mem) return mem;
  try {
    const saved = localStorage.getItem(KEY);
    if (saved && /^[\w-]{8,64}$/.test(saved)) return (mem = saved);
    mem = uuid();
    localStorage.setItem(KEY, mem);
  } catch { mem = mem || uuid(); } // xotira yopiq — şu sessiya uçun
  return mem;
}
