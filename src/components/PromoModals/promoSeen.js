/*
 * Mijoz qaysi reklama oynasini qaçon kŏrganini eslab qoladi (shu qurilmada).
 *   daily — Toşkent sanasi bŏyiça kuniga bir marta;
 *   once  — umuman bir marta.
 * Kalit `id:versiya`: admin "Qayta kŏrsatiş" desa versiya oşadi va oyna yana chiqadi.
 */
const KEY = 'lokma_promo_seen_v1';
export const todayTashkent = (d = new Date()) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Tashkent' });

function read() {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; }
}
function write(map) {
  try {
    // 60 kundan eski yozuvlar tozalanadi — xotira ŏsmasin
    const cutoff = todayTashkent(new Date(Date.now() - 60 * 86400_000));
    const clean = Object.fromEntries(Object.entries(map).filter(([, v]) => v >= cutoff).slice(-200));
    localStorage.setItem(KEY, JSON.stringify(clean));
  } catch { /* xotira yopiq (maxfiy rejim) — har safar kŏrsatilişi mumkin */ }
}

export function shouldShow(p, now = new Date()) {
  const v = read()[p.key];
  if (!v) return true;
  if (p.frequency === 'once') return false;
  return v !== todayTashkent(now);
}
export function markSeen(p, now = new Date()) {
  const map = read();
  map[p.key] = todayTashkent(now);
  write(map);
}
