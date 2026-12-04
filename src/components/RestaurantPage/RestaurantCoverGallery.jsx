import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLockScroll } from '@/hooks/useLockScroll';
import { useModalBackClose } from '@/hooks/useModalBackClose';
import { optimizeCoverUrl, coverIndexFromScroll } from '@/lib/coverImages';
import './RestaurantCoverGallery.css';

/*
 * Muqova rasmlarini TO'LIQ EKRANDA ko'rish (galereya).
 *  · gorizontal surish (scroll-snap), pastdagi mayda rasmlar (bosilsa o'sha rasmga o'tadi), "2 / 5" hisoblagich
 *  · pastga sudrab yopish (rasm barmoq bilan birga siljiydi, fon xiralashadi), X tugmasi, Esc, orqaga tugmasi
 *  · bir marta bosish — tugmalarni yashirish/ko'rsatish (rasmga to'liq e'tibor)
 *  · rasm xato bersa shu slayd o'rniga tushunarli belgi, galereya sinmaydi
 */
export function RestaurantCoverGallery({ images, startIndex = 0, name = '', onClose }) {
  const [index, setIndex] = useState(startIndex);
  const [chrome, setChrome] = useState(true);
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

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') close();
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
    const t = e.touches[0];
    g.current = { y: t.clientY, x: t.clientX, active: true, locked: null };
  };
  const onTouchMove = (e) => {
    const s = g.current;
    if (!s.active) return;
    const t = e.touches[0];
    const dy = t.clientY - s.y;
    const dx = t.clientX - s.x;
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
      className={`rcg${closing ? ' is-closing' : ''}${chrome ? '' : ' is-bare'}`}
      role="dialog" aria-modal="true" aria-label={name}
      style={{ '--rcg-p': p }}
    >
      <div className="rcg__bg" />
      <div className="rcg__top">
        <span className="rcg__count" aria-live="polite">{index + 1} / {n}</span>
        <span className="rcg__name">{name}</span>
        <button type="button" className="rcg__x" onClick={close} aria-label="Yopish">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>

      <div
        className="rcg__stage"
        style={{ transform: `translateY(${drag}px) scale(${1 - p * 0.12})`, transition: drag ? 'none' : 'transform 220ms cubic-bezier(.2,.8,.2,1)' }}
        onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} onTouchCancel={onTouchEnd}
      >
        <div className="rcg__track" ref={trackRef} onScroll={onScroll} onClick={() => setChrome((c) => !c)}>
          {images.map((u, i) => (
            <div className="rcg__slide" key={u}>
              {bad.has(u)
                ? <div className="rcg__bad">Rasm yuklanmadi</div>
                : <img src={optimizeCoverUrl(u, 1600)} alt="" draggable="false" decoding="async" loading={Math.abs(i - startIndex) < 2 ? 'eager' : 'lazy'}
                    onError={() => setBad((s) => new Set(s).add(u))} />}
            </div>
          ))}
        </div>
      </div>

      {n > 1 && (
        <div className="rcg__thumbs" ref={thumbsRef}>
          {images.map((u, i) => (
            <button type="button" key={u} className={i === index ? 'is-on' : ''} onClick={() => goTo(i)} aria-label={`${i + 1}`}>
              <img src={optimizeCoverUrl(u, 160)} alt="" draggable="false" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>,
    document.body,
  );
}
