/*
 * ═══ "ORQAGA" QOIDASI — yagona manba (sof funksiyalar, heç narsaga boğliq emas) ═══
 * Telegram "Назад" tugmasi va sahifalardagi orqaga ŏqlari ŞU qoidadan foydalanadi (hooks/useBack.js).
 *
 * Nega brauzer tarixiga (navigate(-1)) bir ŏzi işonib bŏlmaydi:
 *   • havola orqali kirilganda (startapp=rest_…) sahifa `replace` bilan oçiladi — tarixda qaytadigan joy YŎQ;
 *   • Market / Tŏyxonalar bŏlimi birinçi oçilgan sahifa bŏlişi mumkin;
 *   • bŏlim `market` bŏlib qolsa, `/` ga qaytilganda boş sahifa qaytib `/market` ga sakraydi.
 *
 * Qoida:
 *   /market, /weddings*            → Lokma Go (`/`), bŏlim `go` ga ŏtadi
 *   /market/products               → /market
 *   /restaurant/:id/reserve        → şu restoran sahifasi
 *   /restaurant/:id (restoran/dŏkon) → rŏyxat sahifasidan keliñan bŏlsa orqaga; aks holda ŎZ BŎLIMINIÑ boş sahifasi
 *   boşqa sahifalar               → tarix bŏlsa orqaga; aks holda bŏlim boş sahifasi
 *   /                              → yopiş (Telegram yoki tizim)
 */
export const homeOf = (section) => (section === 'market' ? '/market' : '/');

// Restoran/dŏkon sahifasidan orqaga "tabiiy" qaytiladigan rŏyxat sahifalari
const LIST_PAGE = /^\/($|market$|market\/products$|search$|favorites$|orders$|profile$|discover\/)/;

function explicitParent(pathname) {
  if (pathname === '/market') return { to: '/', section: 'go' };
  if (pathname === '/market/products') return { to: '/market', section: 'market' };
  if (pathname === '/weddings' || pathname.startsWith('/weddings/')) return { to: '/', section: 'go' };
  const rsv = /^\/restaurant\/([^/]+)\/reserve$/.exec(pathname);
  if (rsv) return { to: `/restaurant/${rsv[1]}` };
  return null;
}

/**
 * @param {{pathname:string, prev:string|null, section:'go'|'market'}} p
 *   prev — tarixdagi oldiñi ILOVA içidagi sahifa (yŏq bŏlsa null: havola/yangi oçiliş)
 * @returns {{action:'close'} | {action:'history', section?:string} | {action:'replace', to:string, section?:string}}
 */
export function resolveBack({ pathname, prev, section }) {
  if (pathname === '/') return { action: 'close' };

  const ex = explicitParent(pathname);
  if (ex) {
    return prev === ex.to
      ? { action: 'history', section: ex.section }
      : { action: 'replace', to: ex.to, section: ex.section };
  }

  // Restoran / dŏkon: faqat rŏyxat sahifasidan keliñan bŏlsa orqaga (bron/taom/savat tarixi çalkaşmasin)
  if (/^\/restaurant\/[^/]+$/.test(pathname)) {
    return prev && LIST_PAGE.test(prev)
      ? { action: 'history' }
      : { action: 'replace', to: homeOf(section) };
  }

  // Qolgan sahifalar (taom, savat, qidiruv, buyurtmalar, profil ...)
  return prev ? { action: 'history' } : { action: 'replace', to: homeOf(section) };
}
