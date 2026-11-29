import { useCallback, useEffect, useRef, useState } from 'react';
import { lockScroll, unlockScroll } from '@/lib/scrollLock';
import { useUI } from '@/store/ui';

/*
 * ═══════════════════════════════════════════════════════════
 * PASTGA TORTIB YOPIŞ (swipe to dismiss)
 * ═══════════════════════════════════════════════════════════
 *
 * Telefon ilovalaridagi odatiy xulq: pastdan çiqadigan oynani
 * barmoq bilan pastga tortib yopish.
 *
 * ─── ASOSIY TALAB: TASODIFAN YOPILMASLIK ───
 * Oynaga şunçaki tegiş yoki içidagi rŏyxatni aylantiriş
 * uni YOPMASLIGI kerak. Şuniñ uçun uçta şart:
 *
 *   1. Harakat PASTGA bŏlişi kerak
 *   2. Aylanadigan blok TEPADA turişi kerak — aks holda mijoz
 *      rŏyxatni aylantiryapti, oynani tortmayapti
 *   3. Gorizontal siljiş bŏlsa aralaşmaymiz (karusellar)
 *
 * ─── YOPILIŞ QARORI ───
 * Ikki mezondan biri yetarli:
 *   • uzoq tortildi (balandlikning ~30% dan kŏp), YOKI
 *   • tez tortildi — "otib yuboriş" harakati
 *
 * Ikkinçisi muhim: tajribali foydalanuvçi oynani qisqa,
 * lekin tez harakat bilan yopadi. Faqat masofaga qarasak,
 * bunday harakat işlamay ilova "oğir" his qilinardi.
 */

const CLOSE_RATIO = 0.3;          // panel balandligiga nisbatan
const CLOSE_VELOCITY = 0.55;      // px/ms
const SPRING = 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)';
const EXIT = 'transform 220ms cubic-bezier(0.4, 0, 1, 1), opacity 220ms ease';

export function useSheetDrag(onClose) {
  const panelRef = useRef(null);
  const start = useRef(null);
  const [dy, setDy] = useState(0);
  const [closing, setClosing] = useState(false);

  // Eñ sŏñgi qiymatlar — listener'lar qayta biriktirilmasligi uçun
  const state = useRef({ dy: 0, closing: false, onClose });
  state.current = { dy, closing, onClose };

/*
   * ═══ ORQA FON AYLANMASIN ═══
   *
   * Hisoblagiçli yagona qulf (scrollLock) — bir neçta sheet
   * yoki useLockScroll bilan birga oçilganda ham overflow
   * qolib ketmaydi.
   */
  useEffect(() => {
    lockScroll();
    return () => {
      unlockScroll();
    };
  }, []);

  /*
   * ═══ ANDROID / TELEGRAM "ORQAGA" TUGMASI ═══
   *
   * Bu hook DishModal, AddressSheet, RestaurantInfoSheet va
   * OrderConfirmModal — barçasi tomonidan işlatiladi, şuniñ
   * uçun bu YAGONA joy ularniñ hammasini modal stekiga
   * (store/ui.js) rŏyxatdan ŏtkazadi — har birida alohida
   * yoziş şart emas.
   *
   * `state.current.onClose` yuqoridagi `state.current = {...}`
   * orqali har renderda yañilanadi — şuniñ uçun stekka
   * tŏğridan-tŏğri `state`ni beramiz: orqaga bosilganda
   * har doim EÑ SŎÑGI `onClose` chaqiriladi.
   */
  useEffect(() => {
    const ref = { get current() { return state.current.onClose; } };
    return useUI.getState().pushModal(ref);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /*
   * Barmoq ostidagi aylanadigan blok tepadami.
   *
   * DIQQAT: panelniñ ŎZI ham tekshiriladi. Kŏp oynalarda
   * aynan panel aylanadigan konteyner bŏladi (max-height +
   * overflow-y). Uni tekşirmasak, mijoz rŏyxat ŏrtasida
   * turib pastga tortganda oyna yopilib ketardi.
   */
  const scrollAtTop = useCallback((target) => {
    const panel = panelRef.current;
    let el = target;
    while (el) {
      if (el.scrollHeight > el.clientHeight) {
        const oy = getComputedStyle(el).overflowY;
        if (oy === 'auto' || oy === 'scroll') return el.scrollTop <= 0;
      }
      if (el === panel) break;
      el = el.parentElement;
    }
    return true;
  }, []);

  /*
   * ═══ NIMA UÇUN NATIV LISTENER, React onTouchMove EMAS ═══
   *
   * React touchmove'ni kŏp brauzerlarda PASSIV rejimda
   * biriktiradi. Passiv listener içida `e.preventDefault()`
   * E'TIBORSIZ qoldiriladi.
   *
   * Natijada oyna barmoq ortidan surilar, LEKIN ayni paytda
   * sahifa ham aylanardi — ikkalasi bir vaqtda harakatlanib,
   * tortiş "sirpançiq" his qilinardi.
   *
   * touchstart/touchend passiv qolaveradi: ular preventDefault
   * çaqirmaydi va passiv holat tezroq ishlaydi.
   */
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return undefined;

    const onStart = (e) => {
      if (state.current.closing || e.touches.length !== 1) return;
      const t = e.touches[0];
      start.current = {
        x: t.clientX,
        y: t.clientY,
        time: Date.now(),
        // Xarita kabi ŏz tortiş harakatiga ega joylar (data-sheet-nodrag) varaqni yopmasin
        allowed: scrollAtTop(e.target) && !e.target.closest?.('[data-sheet-nodrag]'),
        decided: false,
        dragging: false,
      };
    };

    const onMove = (e) => {
      const s = start.current;
      if (!s || !s.allowed || state.current.closing) return;
      if (e.touches.length !== 1) return;

      const t = e.touches[0];
      const deltaY = t.clientY - s.y;
      const deltaX = t.clientX - s.x;

      /*
       * Yŏnaliş BIR MARTA hal qilinadi va keyin ŏzgarmaydi.
       * Aks holda diagonal harakatda oyna "sakrab" turardi.
       */
      if (!s.decided) {
        if (Math.abs(deltaY) < 6 && Math.abs(deltaX) < 6) return;
        s.decided = true;
        s.dragging = deltaY > 0 && Math.abs(deltaY) > Math.abs(deltaX);
      }
      if (!s.dragging) return;

      if (e.cancelable) e.preventDefault();
      // Tepaga tortişga yŏl qŏymaymiz, pastga tŏliq ergaşamiz
      setDy(Math.max(0, deltaY));
    };

    const onEnd = () => {
      const s = start.current;
      start.current = null;
      const cur = state.current;
      if (!s || !s.dragging || cur.closing) { setDy(0); return; }

      const height = panel.offsetHeight || 400;
      const elapsed = Math.max(1, Date.now() - s.time);
      const velocity = cur.dy / elapsed;

      if (cur.dy > height * CLOSE_RATIO || velocity > CLOSE_VELOCITY) {
        setClosing(true);
        setDy(height);
        // Animatsiya tugagaç yopamiz — sakraş bŏlmasin
        setTimeout(() => cur.onClose?.(), 200);
      } else {
        setDy(0);
      }
    };

    panel.addEventListener('touchstart', onStart, { passive: true });
    panel.addEventListener('touchmove', onMove, { passive: false });
    panel.addEventListener('touchend', onEnd, { passive: true });
    panel.addEventListener('touchcancel', onEnd, { passive: true });

    return () => {
      panel.removeEventListener('touchstart', onStart);
      panel.removeEventListener('touchmove', onMove);
      panel.removeEventListener('touchend', onEnd);
      panel.removeEventListener('touchcancel', onEnd);
    };
  }, [scrollAtTop]);

  return {
    panelRef,
    dragProps: {
      ref: panelRef,
      style: {
        transform: dy ? `translateY(${dy}px)` : undefined,
        // Tortiş davomida animatsiya YŎQ — barmoqqa aniq ergaşsin
        transition: start.current ? 'none' : (closing ? EXIT : SPRING),
        opacity: closing ? 0.6 : undefined,
        touchAction: 'pan-y',
      },
    },
    // Fon qorayişi ham tortişga ergaşsin — bir butun his
    overlayStyle: {
      transition: closing ? 'opacity 220ms ease' : 'opacity 160ms ease',
      opacity: closing ? 0 : undefined,
    },
    closing,
  };
}
