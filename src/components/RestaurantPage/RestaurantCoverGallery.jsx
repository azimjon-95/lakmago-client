import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLockScroll } from '@/hooks/useLockScroll';
import { useModalBackClose } from '@/hooks/useModalBackClose';
import { optimizeCoverUrl, coverIndexFromScroll } from '@/lib/coverImages';
import { useI18n } from '@/i18n';
import './RestaurantCoverGallery.css';

/*
 * Muqova rasmlari GALEREYASI — yorug' dizayn (hamma restoran/do'konda BIR XIL; matn restoran nomidan olinadi).
 *  · tepada: orqaga · belgi · "Rasmlar galereyasi" + restoran nomi · "3 / 6" hisoblagich
 *  · rasm yumaloq kartada: gorizontal surish (scroll-snap), chap/o'ng strelkalar, "to'liq ekran" tugmasi
 *  · pastda mayda rasmlar (faoli — brend rangli ramka va ✓), bosilsa o'sha rasmga o'tadi
 *  · to'liq ekran: qora fon, rasm kesilmaydi (contain); qaytish — o'sha tugma
 *  · pastga sudrab yopish, orqaga tugmasi (Telegram/brauzer), Esc; rasm xato bersa slayd o'rniga belgi
 */
export function RestaurantCoverGallery({ images, startIndex = 0, name = '', onClose }) {
  const { t } = useI18n();
  const [index, setIndex] = useState(startIndex);
  const [full, setFull] = useState(false);
  const [bad, setBad] = useState(() => new Set());
  const [drag, setDrag] = useState(0);
  const [closing, setClosing] = useState(false);
  const trackRef = useRef(null);
  const thumbsRef = useRef(null);
  const g = useRef({ y: 0, x: 0, active: false, locked: null });
  const n = images.length;

  const close = useCallback(() => {
    setClosing(true);
    setTimeout(onClose, 180);
  }, [onClose]);

  useLockScroll(true);
  useModalBackClose(true, close);

  // Ochilganda tanlangan rasmga (animatsiyasiz) o'tish
  useEffect(() => {
    const el = trackRef.current;
    if (el) el.scrollLeft = startIndex * el.clientWidth;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // To'liq ekranga o'tganda/qaytganda kenglik o'zgaradi — joriy rasmda qolish (animatsiyasiz)
  useLayoutEffect(() => {
    const el = trackRef.current;
    if (el) el.scrollTo({ left: index * el.clientWidth, behavior: 'auto' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [full]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') { if (full) setFull(false); else close(); }
      else if (e.key === 'ArrowRight') goTo(Math.min(n - 1, index + 1));
      else if (e.key === 'ArrowLeft') goTo(Math.max(0, index - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const goTo = (i) => {
    const el = trackRef.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' });
  };

  const onScroll = () => {
    const el = trackRef.current;
    if (!el) return;
    const i = coverIndexFromScroll(el.scrollLeft, el.clientWidth, n);
    if (i !== index) setIndex(i);
  };

  // Faol mayda rasm ko'rinib turishi uchun
  useEffect(() => {
    const t = thumbsRef.current?.children[index];
    t?.scrollIntoView?.({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [index]);

  // Pastga sudrab yopish: faqat vertikal harakat bo'lsa (gorizontal surish bilan to'qnashmaydi)
  const onTouchStart = (e) => {
    const t0 = e.touches[0];
    g.current = { y: t0.clientY, x: t0.clientX, active: true, locked: null };
  };
  const onTouchMove = (e) => {
    const s = g.current;
    if (!s.active) return;
    const t0 = e.touches[0];
    const dy = t0.clientY - s.y;
    const dx = t0.clientX - s.x;
    if (s.locked === null && (Math.abs(dy) > 8 || Math.abs(dx) > 8)) s.locked = Math.abs(dy) > Math.abs(dx) * 1.2 ? 'v' : 'h';
    if (s.locked === 'v') setDrag(Math.max(0, dy));
  };
  const onTouchEnd = () => {
    const s = g.current;
    s.active = false;
    if (s.locked === 'v' && drag > 110) close();
    else setDrag(0);
  };

  const p = Math.min(1, drag / 320);
  return createPortal(
    <div
      className={`rcg${closing ? ' is-closing' : ''}${full ? ' is-full' : ''}`}
      role="dialog" aria-modal="true" aria-label={name}
      style={{ '--rcg-p': p }}
    >
      <div className="rcg__top">
        <button type="button" className="rcg__back" onClick={close} aria-label={t('back')}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <span className="rcg__ico" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3.5" y="4" width="17" height="16" rx="3.5" /><circle cx="9" cy="9.5" r="1.6" /><path d="M20.5 15.5l-4.6-4.6L7 19.8" /></svg>
        </span>
        <div className="rcg__titles">
          <div className="rcg__title">{t('galleryTitle')}</div>
          {name && <div className="rcg__sub">{name}</div>}
        </div>
        <span className="rcg__count" aria-live="polite">{index + 1} / {n}</span>
      </div>

      <div
        className="rcg__stage"
        style={{ transform: drag ? `translateY(${drag}px) scale(${1 - p * 0.1})` : undefined, transition: drag ? 'none' : 'transform 220ms cubic-bezier(.2,.8,.2,1)' }}
        onTouchStart={full ? undefined : onTouchStart} onTouchMove={full ? undefined : onTouchMove} onTouchEnd={full ? undefined : onTouchEnd} onTouchCancel={full ? undefined : onTouchEnd}
      >
        <div className="rcg__frame">
          <div className="rcg__track" ref={trackRef} onScroll={onScroll}>
            {images.map((u, i) => (
              <div className="rcg__slide" key={u}>
                {bad.has(u)
                  ? <div className="rcg__bad">Rasm yuklanmadi</div>
                  : <img src={optimizeCoverUrl(u, 1600)} alt="" draggable="false" decoding="async" loading={Math.abs(i - startIndex) < 2 ? 'eager' : 'lazy'}
                      onError={() => setBad((s) => new Set(s).add(u))} />}
              </div>
            ))}
          </div>
          {n > 1 && (
            <>
              <button type="button" className="rcg__nav rcg__nav--prev" onClick={() => goTo(index - 1)} disabled={index === 0} aria-label="‹">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
              </button>
              <button type="button" className="rcg__nav rcg__nav--next" onClick={() => goTo(index + 1)} disabled={index === n - 1} aria-label="›">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
              </button>
            </>
          )}
          <button type="button" className="rcg__full" onClick={() => setFull((f) => !f)} aria-pressed={full} aria-label={t('galleryFull')}>
            {full
              ? <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 3v6H3M15 21v-6h6M21 9h-6V3M3 15h6v6" /></svg>
              : <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6" /></svg>}
          </button>
        </div>
      </div>

      {n > 1 && (
        <div className="rcg__thumbs" ref={thumbsRef}>
          {images.map((u, i) => (
            <button type="button" key={u} className={i === index ? 'is-on' : ''} onClick={() => goTo(i)} aria-label={`${i + 1}`} aria-current={i === index}>
              <img src={optimizeCoverUrl(u, 200)} alt="" draggable="false" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>,
    document.body,
  );
}
