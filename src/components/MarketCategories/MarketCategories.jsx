import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@/components/Icon';
import { MARKET_HOME_CATEGORIES, catImage, homeCatLabel } from '@/data/marketHomeCategories';
import './MarketCategories.css';

/*
 * ═══ MARKET: KATEGORIYALAR (dizayn maketi 1:1) ═══
 *   [■ Barçasi] (●)(●)(●)(●)(●) [› Boşqa kategoriyalar]
 * Qatorda "Barçasi" + `visible` ta kategoriya (avval MAHSULOTI BORLARI, keyin rŏyxat tartibi) + "Boşqa kategoriyalar".
 * "Boşqa kategoriyalar" — pastdan çiqadigan oynada BARÇA kategoriyalar (4 ustunli setka).
 * Tanlañan kategoriya qatorda doim kŏrinadi (yashirinlar orasida bŏlsa — birinçi ŏriña çiqadi).
 * `available` (Set | null): mahsuloti bor kalitlar; yŏqlari xira (bosish mumkin).
 */
/* Tasodifiy tartib (Fisher–Yates): har kirişda boşqaça; bŏş kategoriyalar oxirida */
function shuffled(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function MarketCategories({
  items = MARKET_HOME_CATEGORIES, value, onChange, available = null, lang = 'uz',
  allLabel = 'Barçasi', ariaLabel = '',
}) {
  // Tartib sahifa oçilganda aralaşadi (items ŏzgarganda qayta); "Barçasi" doim birinçi
  const row = useMemo(() => {
    const has = (c) => (available ? available.has(c.key) : true);
    const mix = shuffled(items);
    return [...mix.filter(has), ...mix.filter((c) => !has(c))];
  }, [items, available]);

  const pick = (key) => onChange(key);
  const dim = (key) => Boolean(available) && !available.has(key);

  // Tanlañan kategoriya qatorda kŏrinib tursin: yumşoq siljib markazga keladi
  const trackRef = useRef(null);
  useEffect(() => {
    const tr = trackRef.current;
    if (!tr) return;
    const el = tr.querySelector('.mcat.is-active');
    if (!el) { tr.scrollTo({ left: 0, behavior: 'smooth' }); return; }
    const left = el.offsetLeft - (tr.clientWidth - el.offsetWidth) / 2;
    tr.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
  }, [value]);

  return (
    <div className="mcats" role="group" aria-label={ariaLabel} data-testid="market-cats">
      {/* "Barçasi" — qotirilgan (surilmaydi); faqat kategoriyalar slayderda */}
      <button type="button" className={`mcat mcat--all ${value === 'all' ? 'is-active' : ''}`} aria-pressed={value === 'all'} onClick={() => pick('all')} data-testid="mcat-all">
        <span className="mcat__art"><Icon name="layoutGrid" size={22} strokeWidth={2.2} /></span>
        <span className="mcat__label">{allLabel}</span>
      </button>
      <div className="mcats__track" ref={trackRef}>
        {row.map((c) => (
          <CatTile key={c.key} c={c} lang={lang} active={value === c.key} dim={dim(c.key)} onClick={() => pick(value === c.key ? 'all' : c.key)} />
        ))}
      </div>
    </div>
  );
}

function CatTile({ c, lang, active, dim, large = false, onClick }) {
  // Rasm: server (admin yuklagan https havola) ustun; bŏlmasa bŏlim papkasidagi rasm (kalit bŏyiça); bŏlmasa emoji
  const img = c.imageUrl || catImage(c.key);
  return (
    <button type="button" aria-pressed={active} data-testid={`mcat-${c.key}`} onClick={onClick}
      className={`mcat ${large ? 'mcat--lg' : ''} ${active ? 'is-active' : ''} ${dim ? 'is-empty' : ''}`}>
      <span className="mcat__art">
        {img
          ? <img src={img} alt="" width="64" height="64" loading="lazy" decoding="async" draggable="false" />
          : <span className="mcat__emoji" aria-hidden="true">{c.emoji}</span>}
      </span>
      <span className="mcat__label">{homeCatLabel(c, lang)}</span>
    </button>
  );
}

/** Pastdan çiqadigan oyna: barça kategoriyalar. Esc / fon / X yopadi; orqa sahifa skrolli qulflanadi. */
function CategorySheet({ title, closeLabel, onClose, children }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; document.removeEventListener('keydown', onKey); };
  }, [onClose]);
  return createPortal(
    <div className="mcsheet" role="dialog" aria-modal="true" aria-label={title} data-testid="mcat-sheet">
      <div className="mcsheet__backdrop" onClick={onClose} />
      <div className="mcsheet__panel">
        <div className="mcsheet__handle" aria-hidden="true" />
        <div className="mcsheet__head">
          <h3>{title}</h3>
          <button type="button" className="mcsheet__close" onClick={onClose} aria-label={closeLabel}><Icon name="x" size={18} strokeWidth={2.4} /></button>
        </div>
        <div className="mcsheet__grid">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
