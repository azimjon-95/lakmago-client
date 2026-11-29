/*
 * ═══ LOKMA MARKET — BOŞ SAHIFA KATEGORIYALARI (yumaloq rasmlar) ═══
 *
 * `key` — UMUMIY KATALOG kaliti (server: constants/catalogCategories.js; mahsulotda `Dish.catalogCategory`). Dŏkonlar rŏyxati
 * (`productCatalogCategories`) va mahsulotlar (`?catalogCategory=`) şu kalit bŏyiça filtrlanadi.
 *
 * Qator tartibi — AYNAN şu massiv tartibi. Yañi kategoriya qŏşiş: bir qator qŏşiñ (+ `src/assets/market-cats/<key>.webp`).
 * RASM: `src/assets/market-cats/<key>.webp` (160×160, yumaloq, şaffof çekka) — fayl papkaga tuşişi bilan ŎZI ulanadi
 * (kalit = fayl nomi). Rasm bŏlmasa — emoji doira (qator heç qaçon buzilmaydi). `all.webp` — "Hammasi" kartochkasi.
 *
 * Tayyor, lekin hozir kŏrsatilmaydigan rasmlar (rŏyxatga qŏşilsa çiqadi): kolbasa_sosiska, qogoz_salfetka, guruch_don,
 * yangi_sabzavot, non_mahsulotlari, ziravorlar.
 */
export const MARKET_HOME_CATEGORIES = [
  { key: 'shaxsiy_gigiyena', emoji: '🧴', uz: 'Şaxsiy gigiyena', uzc: 'Шахсий гигиена', ru: 'Личная гигиена' },
  { key: 'maishiy_kimyo', emoji: '🧼', uz: 'Maişiy kimyo', uzc: 'Маиший кимё', ru: 'Бытовая химия' },
  { key: 'bolalar_oziq_ovqatlari', emoji: '🍼', uz: 'Bolalar ovqati', uzc: 'Болалар овқати', ru: 'Детское питание' },
  { key: 'choy', emoji: '🍵', uz: 'Çoy', uzc: 'Чой', ru: 'Чай' },
  { key: 'shokolad', emoji: '🍫', uz: 'Şokolad', uzc: 'Шоколад', ru: 'Шоколад' },
  { key: 'uy_rozgor_mahsulotlari', emoji: '🏠', uz: 'Uy-rŏzğor', uzc: 'Уй-рўзғор', ru: 'Для дома' },
  { key: 'pechenye', emoji: '🍪', uz: 'Peçenye', uzc: 'Печенье', ru: 'Печенье' },
  { key: 'konserva_mahsulotlari', emoji: '🥫', uz: 'Konservalar', uzc: 'Консервалар', ru: 'Консервы' },
  { key: 'bolalar_gigiyena', emoji: '🧷', uz: 'Bolalar gigiyenasi', uzc: 'Болалар гигиенаси', ru: 'Детская гигиена' },
  { key: 'konfetlar', emoji: '🍬', uz: 'Konfetlar', uzc: 'Конфетлар', ru: 'Конфеты' },
  { key: 'sut_mahsulotlari', emoji: '🥛', uz: 'Sut mahsulotlari', uzc: 'Сут маҳсулотлари', ru: 'Молочные продукты' },
  { key: 'shirinliklar', emoji: '🍰', uz: 'Şirinliklar', uzc: 'Ширинликлар', ru: 'Сладости' },
  { key: 'gazli_ichimliklar', emoji: '🥤', uz: 'Gazli içimliklar', uzc: 'Газли ичимликлар', ru: 'Газировка' },
  { key: 'makaron_mahsulotlari', emoji: '🍝', uz: 'Makaron', uzc: 'Макарон', ru: 'Макароны' },
  { key: 'chips_snacklar', emoji: '🥔', uz: 'Chips va snack', uzc: 'Чипс ва снэк', ru: 'Чипсы и снэки' },
  { key: 'muzqaymoq', emoji: '🍦', uz: 'Muzqaymoq', uzc: 'Музқаймоқ', ru: 'Мороженое' },
  { key: 'yangi_meva', emoji: '🍎', uz: 'Yañi mevalar', uzc: 'Янги мевалар', ru: 'Свежие фрукты' },
  { key: 'souslar', emoji: '🍅', uz: 'Souslar', uzc: 'Соуслар', ru: 'Соусы' },
  { key: 'qahva', emoji: '☕', uz: 'Qahva', uzc: 'Қаҳва', ru: 'Кофе' },
  { key: 'tozalash_vositalari', emoji: '🧹', uz: 'Tozalaş vositalari', uzc: 'Тозалаш воситалари', ru: 'Чистящие средства' },
  { key: 'ichimliklar', emoji: '🧃', uz: 'Içimliklar', uzc: 'Ичимликлар', ru: 'Напитки' },
];

export const MARKET_HOME_KEYS = MARKET_HOME_CATEGORIES.map((c) => c.key);

// Fayl nomi = kalit. Vite papkadagi barça rasmlarni ulaydi (yangi rasm — qŏşimça kod kerak emas).
const IMAGES = import.meta.glob('/src/assets/market-cats/*.webp', { eager: true, query: '?url', import: 'default' });
const BY_KEY = Object.fromEntries(Object.entries(IMAGES).map(([path, url]) => [path.split('/').pop().replace(/\.webp$/, ''), url]));

/** Kategoriya rasmi (URL) yoki null (emoji kŏrsatiladi). */
export const catImage = (key) => BY_KEY[key] || null;

/** Kategoriya nomi tilga qarab (uz — lotin, uzc — kirill, ru). */
export const homeCatLabel = (c, lang = 'uz') => (c ? (c[lang] || c.uz) : '');

/** Rŏyxatdagi kalitlardan qaysilarida rasm YŎQ (testlar va diagnostika uçun). */
export const missingImages = () => MARKET_HOME_KEYS.filter((k) => !BY_KEY[k]);
