/* Dŏkon (Lokma Market) aniqlaş — server services/storeRules.js bilan bir xil (eski serverda isStore bŏlmasa ham). */
export const STORE_CATEGORIES = ['magazin_oziq', 'magazin_meva', 'magazin'];

export function isStoreRestaurant(r) {
  return Boolean(r && (r.isStore || r.kind === 'shop' || STORE_CATEGORIES.includes(r.category)));
}
