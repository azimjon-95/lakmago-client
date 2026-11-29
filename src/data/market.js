/*
 * Lokma Market — mijoz tomonidagi kiçik yordamchilar.
 * Kategoriyalar rŏyxati SERVERDAN keladi (GET /api/market/categories) —
 * bu yerda faqat kŏrsatiş uçun birlik nomlari (server yañilanmagan
 * bŏlsa ham karta buzilmasin).
 */
const UNIT = {
  uz: { dona: 'dona', kg: 'kg', g: 'g', l: 'l', ml: 'ml', qadoq: 'qadoq', bog: "boğ", blok: 'blok' },
  uzc: { dona: 'дона', kg: 'кг', g: 'г', l: 'л', ml: 'мл', qadoq: 'қадоқ', bog: 'боғ', blok: 'блок' },
  ru: { dona: 'шт', kg: 'кг', g: 'г', l: 'л', ml: 'мл', qadoq: 'уп.', bog: 'пучок', blok: 'блок' },
};

/** "kg" → "/ kg". Birlik yŏq (restoran taomi) — bŏş satr. */
export function unitSuffix(unit, lang = 'uz') {
  if (!unit) return '';
  const label = (UNIT[lang] || UNIT.uz)[unit] || unit;
  return `/ ${label}`;
}

/** Kategoriya nomi tilga qarab (server: label — ŏzbekça, ru — rusça). */
export function marketCatLabel(c, lang = 'uz') {
  if (!c) return '';
  return lang === 'ru' ? (c.ru || c.label) : c.label;
}

/** Dŏkon mahsulotimi (restoran taomi emas). */
export const isMarketProduct = (d) => Boolean(d?.marketCategory);
