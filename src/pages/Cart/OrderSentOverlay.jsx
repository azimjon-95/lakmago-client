import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useT } from '@/i18n';
import './OrderSentOverlay.css';

/*
 * ═══ BUYURTMA YUBORILDI → KUZATUV SAHIFASIGA YUMSHOQ O'TISH ═══
 * FAQAT ko'rinish. Qachon ko'rsatiladi (CartPage.jsx hal qiladi):
 *   kind='sent' — NAQD buyurtma serverga yuborildi (restoranga ketdi);
 *   kind='paid' — KARTA: server `isPaid` ni tasdiqladi (CLAUDE.md 1-qoida: to'lov tasdiqlanmaguncha bu oyna HECH QACHON chiqmaydi).
 * Taxminan 1 soniya: belgi chiziladi, keyin `onDone` kuzatuv sahifasiga o'tkazadi (u o'zi ham yumshoq ochiladi).
 */
export const SENT_MS = 1050;
const REDUCED_MS = 350;

export function OrderSentOverlay({ kind = 'sent', onDone }) {
  const t = useT();
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const id = setTimeout(() => done.current?.(), reduced ? REDUCED_MS : SENT_MS);
    return () => clearTimeout(id);
  }, []);
  // body'ga portal: ota-element transform/filter bersa `position: fixed` butun ekran bo'lmay qolmasin
  return createPortal(
    <div className="osent" role="status" aria-live="polite" data-kind={kind}>
      <div className="osent__card">
        <span className="osent__ring" aria-hidden="true" />
        <span className="osent__badge" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path className="osent__tick" d="M5.5 12.8l4.4 4.4L18.8 8" />
          </svg>
        </span>
        <h2 className="osent__title">{kind === 'paid' ? t('orderPaidTitle') : t('orderSentTitle')}</h2>
        <p className="osent__sub">{t('orderSentSub')}</p>
      </div>
    </div>,
    document.body,
  );
}
