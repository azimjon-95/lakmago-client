/*
 * ═══════════════════════════════════════════════════════════
 * TAOM NARXI — HAJM/RAZMER VA QŎŞIMÇALAR
 * ═══════════════════════════════════════════════════════════
 *
 * DIQQAT: bu mantiq serverda ham AYNAN ŞUNDAY yozilgan
 * (lakmago-server/src/services/dishVariants.js). Ikkalasi bir
 * xil natija berişi ŞART — aks holda mijoz ekranda bir summani
 * kŏrib, boşqasini tŏlaydi. Ŏzgartirsañiz — ikkalasini birga.
 *
 * ─── IKKI TUR TANLOV GURUHI ───
 *
 *   addon   — QŎŞIMÇA: narxi taom narxiga QŎŞILADI
 *             (masalan "Pişloq +5 000"). Bir neçtasini tanlaş
 *             mumkin. Avvalgi xatti-harakat — ŏzgarmagan.
 *
 *   variant — HAJM/RAZMER: narxi taom narxini ALMAŞTIRADI
 *             (masalan "33 sm — 61 500", "40 sm — 76 875").
 *             Faqat BITTASI tanlanadi va tanlaş SHART.
 *
 * ─── XATO (nima uçun kerak bŏldi) ───
 *
 * Ma'lumotlar bazaga tŏğridan-tŏğri import qiliñanda hajm
 * guruhlari oddiy qŏşimça sifatida tushdi. Natijada:
 *   • ikkala hajm bir vaqtda tanlanardi;
 *   • narx QŎŞILARDI: 61 500 + 61 500 + 76 875 = 199 875 —
 *     mijozdan uç barobar kŏp pul olinardi.
 *
 * ─── ESKI MA'LUMOT (kind yozilmagan) ───
 *
 * Admin guruhni aniq belgilamagan bŏlsa, ehtiyotkor aniqlaş
 * işlaydi — UÇALA şart birga bajarilişi kerak:
 *   1) sarlavhada hajm sŏzi bor ("Porsiya hajmi", "Razmer",
 *      "Gramm", "Размер" ...);
 *   2) kamida 2 ta variant;
 *   3) HAR BIR variant narxi taom narxiniñ kamida yarmi —
 *      ya'ni bu tŏliq narx, qŏşimça emas ("Pişloq +5 000"
 *      bu şartdan ŏtmaydi).
 * Admin `kind` ni aniq belgilasa — aniqlaş ishlatilmaydi.
 */

const SIZE_WORDS = /(hajm|razmer|o['‘ʻ’`]?lcham|porsiya|portsiya|gramm?|\bgr\b|size|litr|объ[её]м|размер|порци|вес|литр)/i;

/** Guruh hajm/razmer (narxni almashtiruvchi) guruhimi. */
export function isVariantGroup(group, basePrice) {
  if (!group) return false;
  if (group.kind === 'variant') return true;
  if (group.kind === 'addon') return false;

  const options = group.options || [];
  if (options.length < 2) return false;
  if (!SIZE_WORDS.test(String(group.title || ''))) return false;

  const base = Number(basePrice) || 0;
  if (base <= 0) return false;
  return options.every((o) => Number(o.price) >= base * 0.5);
}

/** Option qaysi guruhga tegişli — avval id, keyin nom bŏyicha. */
function groupOf(groups, option) {
  const oid = String(option?.id ?? option?._id ?? '');
  return groups.find((g) => (g.options || []).some((o) => (
    (oid && String(o.id ?? o._id ?? '') === oid) || o.name === option?.name
  ))) || null;
}

/**
 * Bitta taom narxi (tanlovlar bilan).
 *
 * variant tanlañan bŏlsa — uniñ narxi taom narxini ALMAŞTIRADI,
 * qŏşimçalar esa ustiga QŎSHILADI.
 */
export function dishUnitPrice(dish, selectedOptions = []) {
  const groups = dish?.optionGroups || [];
  let base = Number(dish?.price) || 0;
  let addons = 0;
  let variantSet = false;

  for (const opt of selectedOptions || []) {
    const g = groupOf(groups, opt);
    const price = Number(opt?.price) || 0;
    if (g && isVariantGroup(g, dish?.price)) {
      // Bitta variant guruhida faqat bittasi hisobga olinadi
      if (!variantSet) { base = price; variantSet = true; }
    } else {
      addons += price;
    }
  }

  return base + addons;
}

/** Variant guruhiniñ eñ arzon varianti — oldindan tanlaş uchun. */
export function cheapestOption(group) {
  return [...(group?.options || [])]
    .sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0))[0] || null;
}
