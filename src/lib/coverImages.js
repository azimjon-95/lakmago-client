/*
 * Restoran ichki sahifasi muqovasi (slayder) — sof yordamchilar (node testlarida tekshiriladi).
 * Server `coverImages` ni allaqachon tozalab beradi; bu yerda baribir himoya: faqat https, takrorsiz, ko'pi bilan MAX.
 */
export const MAX_COVER_IMAGES = 6;
export const COVER_AUTOPLAY_MS = 4500;      // slaydlar orasidagi vaqt
export const COVER_RESUME_MS = 7000;        // foydalanuvchi qo'lda surgandan keyin avto-aylanish qayta boshlanish vaqti

/** Yaroqli rasm manzillari: string, https, takrorsiz, ko'pi bilan 6 */
export function normalizeCoverUrls(list, max = MAX_COVER_IMAGES) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const u of list) {
    if (typeof u !== 'string') continue;
    const s = u.trim();
    if (!/^https:\/\//i.test(s) || out.includes(s)) continue;
    out.push(s);
    if (out.length >= max) break;
  }
  return out;
}

/** Cloudinary: avtomatik format/sifat, retina uchun kengligi 1200 (kattalashtirmaydi), kesmaydi — kesishni CSS cover qiladi */
export function optimizeCoverUrl(url, width = 1200) {
  if (typeof url !== 'string' || !url.includes('/upload/') || url.includes('/upload/f_auto')) return url;
  return url.replace('/upload/', `/upload/f_auto,q_auto,w_${width},c_limit/`);
}

/** Keyingi slayd indeksi (oxirgidan boshiga) */
export const nextCoverIndex = (i, n) => (n > 0 ? (i + 1) % n : 0);

/** scrollLeft va slayd kengligidan faol indeks */
export const coverIndexFromScroll = (scrollLeft, width, n) => {
  if (!width || n <= 0) return 0;
  return Math.min(n - 1, Math.max(0, Math.round(scrollLeft / width)));
};
