import { useEffect, useRef } from 'react';
import { useUI } from '@/store/ui';

/**
 * Modalni Android tizim / Telegram "orqaga" tugmasi bilan
 * yopiş navbatiga rŏyxatdan ŏtkazadi.
 *
 * `useLockScroll(open)` bilan bir xil naqş — faqat `isOpen`
 * true bŏlganda rŏyxatda turadi, false bŏlsa yoki komponent
 * unmount bŏlsa avtomatik chiqariladi.
 *
 * @param {boolean} isOpen — modal HOZIR kŏrinadimi. Ba'zi
 *   modallar doim mount bŏlib turadi va faqat şu bayroq bilan
 *   yaşiriladi (masalan AuthGateModal) — şuniñ uçun mount/
 *   unmount emas, aynan şu qiymat kuzatiladi.
 * @param {() => void} onBack — orqaga bosilganda çaqiriladigan
 *   funksiya (odatda modalniñ ŏz yopiş funksiyasi). Har
 *   renderda YAÑILANADI — masalan AddressFlow kabi kŏp
 *   bosqiçli oqimlar bosqiçga qarab turli funksiya berişi
 *   mumkin (avval IÇKI bosqiçni qaytaradi, oxirida modalni
 *   butunlay yopadi) — eski (stale) funksiya emas, HAR DOIM eñ
 *   sŏñgisi chaqiriladi.
 */
export function useModalBackClose(isOpen, onBack) {
  const ref = useRef(onBack);
  ref.current = onBack;

  useEffect(() => {
    if (!isOpen) return undefined;
    return useUI.getState().pushModal(ref);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);
}
