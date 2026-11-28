/*
 * Reklama chastotasi uchun anonim mijoz belgisi.
 * Server chastotani foydalanuvchi ID (kirgan bo'lsa) yoki qurilma / shu belgi bo'yicha yuritadi —
 * shuning uchun brauzer xotirasi tozalansa ham, reklama sanog'i serverda saqlanadi.
 * Belgi tasodifiy (shaxsiy ma'lumot emas) va faqat reklama sanog'i uchun ishlatiladi.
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
  } catch { mem = mem || uuid(); } // xotira yopiq — shu sessiya uchun
  return mem;
}
