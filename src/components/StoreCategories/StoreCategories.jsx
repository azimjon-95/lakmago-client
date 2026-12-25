import { memo } from 'react';
import { Icon } from '@/components/Icon';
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

const Card = memo(function Card({ card, index, onPick, countLabel }) {
  return (
    <button type="button" className={`scat ${card.all ? 'scat--all' : ''}`} style={{ '--i': index }} onClick={() => onPick(card)} data-testid={`scat-${card.id}`}>
      <span className="scat__art">
        {card.all ? <Icon name="layoutGrid" size={30} strokeWidth={2.1} /> : <Art card={card} size={72} />}
      </span>
      <span className="scat__name">{card.label}</span>
      <span className="scat__count">{countLabel(card.count)}</span>
    </button>
  );
});

export function StoreCategoryGrid({ cards, onPick, countLabel, loading = false }) {
  if (loading) {
    return (
      <div className="scat-grid" aria-busy="true">
        {Array.from({ length: 6 }).map((_, i) => <div key={i} className="scat scat--sk" />)}
      </div>
    );
  }
  return (
    <div className="scat-grid" role="list" data-testid="store-cats">
      {cards.map((c, i) => <div role="listitem" key={c.id} className="scat-cell"><Card card={c} index={i} onPick={onPick} countLabel={countLabel} /></div>)}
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
