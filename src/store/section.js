import { create } from 'zustand';
import { applySectionTheme } from '@/lib/telegram';

/*
 * ═══ JORIY BŎLIM: Lokma Go (taomlar) yoki Lokma Market (dŏkonlar) ═══
 *
 * Market'ga kirilgaç mijoz pastki menyu (Qidiruv, Buyurtmalar, Profil),
 * savat va boşqa sahifalarga ŏtsa ham MARKET'da qoladi: rañlar yaşil,
 * "Boş" tugmasi /market'ga, qidiruv dŏkon mahsulotlarini qidiradi.
 * Lokma Gŏga faqat "Lokma Go" tugmasi (bosh sahifa oçilganda) qaytaradi.
 *
 * sessionStorage — Telegram oynasi yopilib qayta oçilsa ilova odatdagidek
 * Lokma Gŏdan boşlanadi; oçiq turgan seans davomida bŏlim saqlanadi
 * (sahifa yañilansa ham).
 */
const KEY = 'lokma_section';
const read = () => {
  try { return sessionStorage.getItem(KEY) === 'market' ? 'market' : 'go'; } catch { return 'go'; }
};

export const useSection = create((set, get) => ({
  section: read(),
  setSection: (section) => {
    const next = section === 'market' ? 'market' : 'go';
    if (get().section !== next) {
      try { sessionStorage.setItem(KEY, next); } catch { /* bloklangan */ }
      set({ section: next });
    }
    applySectionTheme(next);
  },
}));

/** Ilova oçilganda saqlañan bŏlimni qŏllaş (App bir marta çaqiradi). */
export function initSectionTheme() {
  applySectionTheme(useSection.getState().section);
}
