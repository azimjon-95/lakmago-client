import { useEffect } from 'react';
import { lockScroll, unlockScroll } from '@/lib/scrollLock';
/**
 * Modal oçilganda orqa fon scroll bŏlmasligi uchun.
 *
 * iOS Safari'da `overflow: hidden` yetarli emas — sahifa baribir
 * suriladi. Şuniñ uçun `position: fixed` bilan joyini qotiramiz
 * va yopilganda ŏşa joyga qaytaramiz.
 *
 * Bir neçta modal birga oçilsa ham xavfsiz: hisoblagiç
 * (src/lib/scrollLock.js) faqat oxirgi unlock'da stilni tiklaydi.
 * Aks holda overflow: hidden qolib, sahifa scroll qotib qolardi.
 */
export function useLockScroll(locked) {
  useEffect(() => {
    if (!locked) return undefined;

    lockScroll();
    return () => {
      unlockScroll();
    };
  }, [locked]);
}