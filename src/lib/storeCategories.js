import { catImage, homeCatLabel } from '@/data/marketHomeCategories';
import { marketCatLabel } from '@/data/market';
import { CATALOG_LABEL_FROM } from '@/data/storeCatMosaic';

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
    [...counts.keys()].filter((k) => k !== OTHER_KEY).forEach((k) => {
      const m = (market?.categories || []).find((c) => c.value === CATALOG_LABEL_FROM[k]);
      push(k, m ? marketCatLabel(m, lang) : humanize(k), m?.emoji || '🛒', catImage(k));
    });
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
