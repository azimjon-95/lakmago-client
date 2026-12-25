import { memo, useMemo } from 'react';
import { Icon } from '@/components/Icon';
import { SHAPES } from '@/data/storeCatMosaic';
import { conceptOf, layoutStoreMosaic } from '@/lib/storeMosaic';
import './StoreCategories.css';

/*
 * ═══ DO'KON: KATEGORIYA KARTOCHKALARI (asimmetrik mozaika) ═══
 * Joylashuv: data/storeCatMosaic.js (slotlar) → lib/storeMosaic.js (grid chiziqlari). Bosilsa — shu kategoriya mahsulotlari.
 * Rasm: namunadagi kategoriyalar — assets/store-cats/<concept>.webp; qolganlari — admin yuklagan rasm → papkadagi rasm → emoji.
 */
const FILES = import.meta.glob('/src/assets/store-cats/*.webp', { eager: true, query: '?url', import: 'default' });
const ART = Object.fromEntries(Object.entries(FILES).map(([p, url]) => [p.split('/').pop().replace('.webp', ''), url]));
const u = (n) => `calc(${n} * var(--u))`;
const box = ([x, y, w, h]) => ({ left: u(x), top: u(y), width: u(w), height: u(h) });

const Arrow = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9.5 5.5L16 12l-6.5 6.5" /></svg>
);

/** Kontur + gradient + pastki yengil qirra (cho'zilmaydi: viewBox = slot o'lchami) */
function Shape({ slot, bg, id }) {
  const [angle, ...colors] = bg;
  const rad = ((angle - 90) * Math.PI) / 180;
  const dx = Math.cos(rad) / 2; const dy = Math.sin(rad) / 2;
  const d = slot.shape ? SHAPES[slot.shape] : null;
  const draw = (props) => (d ? <path d={d} {...props} /> : <rect width={slot.w} height={slot.h} rx={slot.rx} {...props} />);
  return (
    <svg className="scat__shape" viewBox={`0 0 ${slot.w} ${slot.h}`} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1={0.5 - dx} y1={0.5 - dy} x2={0.5 + dx} y2={0.5 + dy}>
          {colors.map((c, i) => <stop key={c} offset={i / (colors.length - 1)} stopColor={c} />)}
        </linearGradient>
      </defs>
      {draw({ fill: colors[colors.length - 1] })}
      {draw({ fill: '#000', opacity: 0.07 })}
      <g transform="translate(0 -2.5)">{draw({ fill: `url(#${id})` })}</g>
    </svg>
  );
}

const Card = memo(function Card({ item, onPick, countLabel }) {
  const { card, index, slot, concept, atHome, bg, dark, text } = item;
  const photo = concept ? ART[concept.id] : '';
  let art = atHome ? concept.art : slot.art;
  if (concept && !atHome && slot.v === 'bottom') art = [art[0] - 18, art[1], art[2] + 36, art[3]];   // keng fotolar kichrayib qolmasin
  // Kichik kartochkada nom 2 qator bo'lsa, rasm biroz kichrayadi — matn ustiga tushmaydi (5-qator 2 qatorga mo'ljallangan)
  if (slot.v === 'bottom' && text.lines > 1 && slot.row === 0) { const k = 0.84; art = [art[0] + (art[2] * (1 - k)) / 2, art[1], art[2] * k, art[3] * k]; }
  const src = photo || card.image;
  const hideArrow = !slot.arrow || (slot.id === 'w3' && card.count > 999);
  const t = slot.text;
  return (
    <button
      type="button" className={`scat scat--${slot.v}${dark ? ' is-dark' : ''}`} data-slot={slot.id} data-testid={`scat-${card.id}`}
      style={{ gridColumn: item.col, gridRow: item.row, '--i': index }} onClick={() => onPick(card)}
    >
      <Shape slot={slot} bg={bg} id={`scat-g-${card.id}`} />
      <span className="scat__art" style={box(art)} aria-hidden="true">
        {src
          ? <img className="scat__img" src={src} alt="" width={Math.round(art[2])} height={Math.round(art[3])} loading={index < 7 ? 'eager' : 'lazy'} decoding="async" draggable="false" />
          : <span className="scat__emoji" style={{ fontSize: u(art[3] * 0.74) }}>{card.emoji}</span>}
      </span>
      <span className="scat__text" style={{ left: u(t.x), width: u(t.w), [slot.v === 'top' ? 'top' : 'bottom']: u(t.y) }}>
        <span className="scat__name" style={{ fontSize: u(text.fs) }}>{card.label}</span>
        <span className="scat__count">{countLabel(card.count)}</span>
      </span>
      {!hideArrow && <span className="scat__go" style={{ left: u(slot.arrow[0] - slot.arrow[2] / 2), top: u(slot.arrow[1] - slot.arrow[2] / 2), width: u(slot.arrow[2]), height: u(slot.arrow[2]) }}><Arrow /></span>}
    </button>
  );
});

const SKELETON = Array.from({ length: 7 }, (_, i) => ({ id: `sk${i}`, label: '', count: 0 }));

export const StoreCategoryGrid = memo(function StoreCategoryGrid({ cards, onPick, countLabel, loading = false }) {
  const blocks = useMemo(() => layoutStoreMosaic(loading ? SKELETON : cards), [cards, loading]);
  return (
    <div className="scat-mosaic" aria-busy={loading || undefined} data-testid={loading ? 'store-cats-loading' : 'store-cats'}>
      {blocks.map((b) => (
        <div key={b.key} className="scat-block" style={{ height: u(b.h), gridTemplateColumns: b.cols, gridTemplateRows: b.rows }}>
          {b.items.map((item) => (loading
            ? <div key={item.card.id} className="scat scat--sk" style={{ gridColumn: item.col, gridRow: item.row }}><Shape slot={item.slot} bg={[160, '#F3F5F4', '#EAEEEC']} id={`scat-g-${item.card.id}`} /></div>
            : <Card key={item.card.id} item={item} onPick={onPick} countLabel={countLabel} />))}
        </div>
      ))}
    </div>
  );
});

function HeadArt({ card }) {
  const src = ART[conceptOf(card)?.id] || card.image;
  return src
    ? <img className="scat-head__img" src={src} alt="" width="34" height="34" decoding="async" draggable="false" />
    : <span className="scat-head__emoji" aria-hidden="true">{card.emoji}</span>;
}

/** Tanlangan kategoriya sarlavhasi: orqaga (kategoriyalarga), nom, soni */
export function StoreCategoryHead({ card, onBack, backLabel, countLabel }) {
  return (
    <div className="scat-head">
      <button type="button" className="scat-head__back" onClick={onBack} aria-label={backLabel} data-testid="scat-back">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
      </button>
      <span className="scat-head__art">{card.all ? <Icon name="layoutGrid" size={20} strokeWidth={2.2} /> : <HeadArt card={card} />}</span>
      <h2 className="scat-head__title">{card.label}</h2>
      <span className="scat-head__count">{countLabel(card.count)}</span>
    </div>
  );
}
