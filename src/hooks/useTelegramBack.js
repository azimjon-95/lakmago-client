import { useCallback, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useBack, useTrackTrail } from '@/hooks/useBack';
import { getTelegram } from '@/lib/telegram';
import { useUI } from '@/store/ui';
import { useWeddingFrame } from '@/store/weddingFrame';

/*
 * ═══════════════════════════════════════════════════════════
 * ANDROID / TELEGRAM "ORQAGA" TUGMASI
 * ═══════════════════════════════════════════════════════════
 *
 * MUAMMO: Android'da tizim pastki "<" tugmasi bosilganda,
 * heç qanday maxsus işlov bŏlmasa, Telegram WebApp'ni
 * DARHOL yopib qŏyardi — oçiq modal yoki içki sahifa bŏlsa
 * ham, mijoz kutmagan holda butun ilovadan çiqib ketardi.
 *
 * YEÇIM: Telegram.WebApp.BackButton — rasmiy API. Kŏrsatilgan
 * bŏlsa, Android tizim Back tugmasi WebApp'ni yopiş ŏrniga
 * şu tugmaniñ `onClick` hodisasini chaqiradi. Mantiq
 * NAVBATI BILAN:
 *
 *   1. Modal oçiq          → faqat EÑ YUQORI modalni yop
 *   2. Modal yŏq, sahifa≠"/" → lib/backRoute.js qoidasi (hooks/useBack.js)
 *   3. Modal yŏq, sahifa="/" → Telegram.WebApp.close()
 *
 * iOS'GA TA'SIRI YŎQ: iOS'da tizim Back tugmasi UMUMAN yŏq
 * (faqat swipe yoki header'dagi ŏz Back tugmasi bor).
 * BackButton.show()/hide()/onClick() Telegram'niñ ŎZ UI
 * elementini boşqaradi — iOS gesture yoki header'ga tegmaydi.
 * disableVerticalSwipes (lib/telegram.js) bilan ham
 * aralaşmaydi — u pastga SWIPE bilan yopilişni bloklaydi,
 * bu yerda esa Back TUGMASI (yoki Telegram'niñ yuqori çap
 * burçakdagi ŏq belgisi) bilan ishlanadi.
 *
 * TELEGRAM TAŞQARISIDA (oddiy brauzer, authMode='web'):
 * `tg?.BackButton` mavjud emas — effekt darhol tŏxtaydi, heç
 * narsa qilinmaydi, xato bermaydi. Brauzerniñ ŏz tizim Back
 * tugmasi (Android'dagi native) ŏzgarişsiz, brauzerniñ
 * standart tarix (history) mexanizmi orqali ishlayveradi.
 */
export function useTelegramBack() {
  const { pathname } = useLocation();
  useTrackTrail();
  const back = useBack();
  const modalCount = useUI((s) => s.modalCount);
  const tg = getTelegram();

  const onBack = useCallback(() => {
    /*
     * `useUI.getState()` — Zustand'niñ tŏğridan-tŏğri,
     * EÑ SŎÑGI holatni ŏqiş usuli. `modalCount` (yuqorida,
     * `useUI((s) => s.modalCount)`) faqat BackButton kŏrsatish/
     * yaşiriş uçun kerak (quyidagi useEffect); bu yerda esa
     * `onBack` closure eskirib qolmasligi uçun (masalan tez
     * ketma-ket ikkita modal oçilib yopilganda) har doim
     * JORIY holatdan ŏqiymiz.
     */
    if (useUI.getState().modalCount > 0) {
      useUI.getState().closeTopModal();
      return;
    }
    // Tŏyxonalar içida (masalan tŏyxona sahifasi) — avval iframe içida orqaga
    const wf = useWeddingFrame.getState();
    if (wf.visible && wf.canGoBack && typeof wf.goBack === 'function') {
      wf.goBack();
      return;
    }
    // Qoida: lib/backRoute.js — Market/Tŏyxonalar → Lokma Go; dŏkon/restoran → ŏz bŏliminiñ boş sahifasi (havola orqali kirilgan bŏlsa ham)
    if (!back()) tg?.close?.();
  }, [back, tg]);

  useEffect(() => {
    if (!tg?.BackButton) return undefined; // Telegram yŏq / eski versiya

    const show = modalCount > 0 || pathname !== '/';
    if (show) tg.BackButton.show();
    else tg.BackButton.hide();

    tg.BackButton.onClick(onBack);
    return () => tg.BackButton.offClick(onBack);
  }, [tg, onBack, modalCount, pathname]);
}
