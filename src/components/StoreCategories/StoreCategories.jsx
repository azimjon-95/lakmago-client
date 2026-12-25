import { memo } from 'react';
import { Icon } from '@/components/Icon';
import { layoutStoreRows } from '@/lib/storeCategories';
import './StoreCategories.css';

/*
 * ═══ DO'KON: KATEGORIYA KARTOCHKALARI ═══
 * Do'kon sahifasida mahsulotlar o'rniga: [rasm] nom, soni. Bosilsa — shu kategoriya mahsulotlari (StoreCategoryHead + setka).
 * Rasm: server (admin yuklagan) → bo'lim papkasidagi rasm → emoji. "Barcha mahsulot" kartochkasi — birinchi.
 */
function Art({ card, size }) {
  return card.image
    ? <img className="scat__img" src={card.image} alt="" width={size} height={size} loading="lazy" decoding="async" draggable="false" />
    : <span className="scat__emoji" aria-hidden="true">{card.emoji}</span>;
}

const ART = { 1: 64, 2: 56, 3: 64, 4: 50, 5: 40 };   // qator hajmi → rasm o'lchami (px)

const Card = memo(function Card({ card, index, size, onPick, countLabel }) {
  const art = ART[size] || 56;
  return (
    <button type="button" className={`scat ${card.all ? 'scat--all' : ''}`} style={{ '--i': index, '--art': `${art}px` }} data-tone={index % 5} onClick={() => onPick(card)} data-testid={`scat-${card.id}`}>
      <span className="scat__art">
        {card.all ? <Icon name="layoutGrid" size={Math.round(art * 0.5)} strokeWidth={2.1} /> : <Art card={card} size={art} />}
      </span>
      <span className="scat__name">{card.label}</span>
      <span className="scat__count">{countLabel(card.count)}</span>
    </button>
  );
});

export function StoreCategoryGrid({ cards, onPick, countLabel, loading = false }) {
  if (loading) {
    return (
      <div className="scat-rows" aria-busy="true">
        {[2, 3, 3].map((n, r) => (
          <div key={r} className="scat-row" data-size={n}>
            {Array.from({ length: n }).map((_, i) => <div key={i} className="scat-cell"><div className="scat scat--sk" /></div>)}
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="scat-rows" role="list" data-testid="store-cats">
      {layoutStoreRows(cards).map((row, r) => (
        <div key={r} className="scat-row" data-size={row.size} role="presentation">
          {row.items.map(({ card, index }) => (
            <div role="listitem" key={card.id} className="scat-cell"><Card card={card} index={index} size={row.size} onPick={onPick} countLabel={countLabel} /></div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** Tanlangan kategoriya sarlavhasi: orqaga (kategoriyalarga), nom, soni */
export function StoreCategoryHead({ card, onBack, backLabel, countLabel }) {
  return (
    <div className="scat-head">
      <button type="button" className="scat-head__back" onClick={onBack} aria-label={backLabel} data-testid="scat-back">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
      </button>
      <span className="scat-head__art">{card.all ? <Icon name="layoutGrid" size={20} strokeWidth={2.2} /> : <Art card={card} size={36} />}</span>
      <h2 className="scat-head__title">{card.label}</h2>
      <span className="scat-head__count">{countLabel(card.count)}</span>
    </div>
  );
}
