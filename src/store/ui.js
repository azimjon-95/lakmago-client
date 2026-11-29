import { create } from 'zustand';

/*
 * ═══════════════════════════════════════════════════════════
 * MODAL STEKI — Android / Telegram "orqaga" tugmasi uçun
 * ═══════════════════════════════════════════════════════════
 *
 * Oddiy HISOBLAGIÇ (faqat son) YETARLI EMAS: u "neçta modal
 * oçiq" degan savolga javob beradi, lekin "orqaga bosilganda
 * QAYSI modalni yopiş kerak" degan savolga javob BERA OLMAYDI.
 * Ikkita modal ustma-ust oçilganda (masalan AuthGateModal
 * ustiga DishModal), hisoblagiç ikkalasini ham bir xil
 * kŏradi — qaysi biri "tepada" ekanini bilolmaydi.
 *
 * Şuniñ uçun STEK: har bir oçiq modal ŏziniñ yopiş
 * funksiyasini (`ref` — har render yañilanadigan, doim
 * SŎÑGI holatni kŏrsatuvçi ob'ekt) şu yerga navbatga
 * qŏyadi. Orqaga bosilganda FAQAT EÑ YUQORIDAGI modalniñ
 * ŏz (haqiqiy, UI holatini ŏzgartiradigan) funksiyasi
 * çaqiriladi — modal çindan ham ekrandan yŏqoladi, şunçaki
 * hisoblagiç kamaymaydi.
 *
 * Işlatiş uçun tŏğridan-tŏğri emas — src/hooks/
 * useModalBackClose.js orqali.
 */
export const useUI = create((set, get) => ({
  modalStack: [],
  modalCount: 0,

  /**
   * Modal oçilganda rŏyxatga qŏshadi.
   * @param {{ current: () => void }} ref — modalniñ joriy
   *   yopiş funksiyasini uşlab turuvçi ob'ekt (har render
   *   yañilanadi, şuniñ uçun har doim sŏñgi holatni oladi)
   * @returns {() => void} tozalaş funksiyasi — modal
   *   yopilganda/unmount bŏlganda albatta çaqirilişi kerak
   */
  pushModal: (ref) => {
    set((s) => {
      const modalStack = [...s.modalStack, ref];
      return { modalStack, modalCount: modalStack.length };
    });
    return () => set((s) => {
      const modalStack = s.modalStack.filter((r) => r !== ref);
      return { modalStack, modalCount: modalStack.length };
    });
  },

  /** Orqaga tugmasi bosilganda — EÑ YUQORI modalni yopadi. */
  closeTopModal: () => {
    const { modalStack } = get();
    modalStack[modalStack.length - 1]?.current?.();
  },
}));
