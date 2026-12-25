import { catImage, homeCatLabel } from '@/data/marketHomeCategories';
import { marketCatLabel } from '@/data/market';

/*
 * Do'kon sahifasi: mahsulotlar KATEGORIYA KARTOCHKALARI bo'lib chiqadi (bosilganda shu kategoriya mahsulotlari).
 * Kartochkalar manbai:
 *   • YANGI server: menyu indeksi `catalog: [{ key, count }]` — Market bosh sahifasidagi KATALOG kalitlari (admin boshqaradi,
 *     rasmli); bo'lim so'rovi `section=cat:<kalit>`;
 *   • ESKI server (`catalog` yo'q): marketCategory bo'limlari (emoji bilan) — avvalgi `section=<kalit>` so'rovi.
 * Natija: [{ id, section, label, emoji, image, count }] — ko'rsatish tartibi: admin ro'yxati, keyin ro'yxatda yo'qlar, oxirida "Boshqa".
 */
export const CAT_SECTION_PREFIX = 'cat:';
export const OTHER_KEY = '__other__';

const humanize = (key) => String(key || '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

export function buildStoreCategoryCards({ menuIndex, market, lang = 'uz', otherLabel = 'Boshqa' }) {
  if (!menuIndex) return [];
  const out = [];

  if (Array.isArray(menuIndex.catalog)) {
    const meta = Array.isArray(market?.catalogCategories) ? market.catalogCategories : [];
    const counts = new Map(menuIndex.catalog.map((c) => [c.key, c.count]));
    const push = (key, label, emoji, image) => {
      const count = counts.get(key);
      if (!(count > 0)) return;
      out.push({ id: key, section: `${CAT_SECTION_PREFIX}${key}`, label, emoji: emoji || '🛒', image: image || '', count });
      counts.delete(key);
    };
    meta.forEach((c) => push(c.key, homeCatLabel(c, lang) || humanize(c.key), c.emoji, c.imageUrl || catImage(c.key)));
    // Ro'yxatda yo'q (nofaol/eski) kalitlar — baribir mahsuloti bor, yo'qolib qolmasin
    [...counts.keys()].filter((k) => k !== OTHER_KEY).forEach((k) => push(k, humanize(k), '🛒', catImage(k)));
    push(OTHER_KEY, otherLabel, '🛍️', '');
    return out;
  }

  // Eski server
  const byKey = new Map((menuIndex.sections || []).map((s) => [s.key, s.count]));
  (market?.categories || []).forEach((c) => {
    const n = byKey.get(c.value);
    if (n > 0) { out.push({ id: c.value, section: c.value, label: marketCatLabel(c, lang), emoji: c.emoji || '🛒', image: '', count: n }); byKey.delete(c.value); }
  });
  byKey.forEach((n, key) => { if (key !== OTHER_KEY && n > 0) out.push({ id: key, section: key, label: humanize(key), emoji: '🛒', image: '', count: n }); });
  if (byKey.get(OTHER_KEY) > 0) out.push({ id: OTHER_KEY, section: OTHER_KEY, label: otherLabel, emoji: '🛍️', image: '', count: byKey.get(OTHER_KEY) });
  return out;
}

/*
 * Kartochkalarni "tartibsiz" qatorlarga bo'lish: 2 · 3 · 5 · 3 · 4 · 3 · 5 · 2 … (takrorlanadi).
 * Tor qatorga (5 yoki 4 ta) uzun nomli kartochka tushmasin — nom sig'maydi: shunda qator kichraytiriladi.
 * Birinchi qator doim 2 ta ("Barcha mahsulot" keng). Natija: [{ size, items: [{ card, index }] }]; index — umumiy tartib (animatsiya kechikishi).
 */
export const ROW_PATTERN = [2, 3, 5, 3, 4, 3, 5, 2];
const maxWord = (s) => String(s || '').split(/\s+/).reduce((m, w) => Math.max(m, w.length), 0);
function fits(chunk, size) {
  if (size >= 5) return chunk.every((c) => maxWord(c.label) <= 10 && String(c.label).length <= 20);
  if (size === 4) return chunk.every((c) => maxWord(c.label) <= 11 && String(c.label).length <= 24);
  return true;
}
export function layoutStoreRows(cards) {
  const rows = [];
  let at = 0; let p = 0;
  while (at < cards.length) {
    let size = Math.min(ROW_PATTERN[p % ROW_PATTERN.length], cards.length - at);
    while (size > 3 && !fits(cards.slice(at, at + size), size)) size -= 1;
    rows.push({ size, items: cards.slice(at, at + size).map((card, k) => ({ card, index: at + k })) });
    at += size; p += 1;
  }
  return rows;
}
