import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import { NOTE_MAX, appendChip, limitTyping, noteLength } from '@/lib/orderNote';
import './OrderNote.css';

/*
 * Restoranga IXTIYORIY izoh. Yig'ilgan holatda bitta qator ("＋ Restoranga izoh qo'shish · ixtiyoriy"),
 * izoh bor bo'lsa — uning qisqa ko'rinishi. Bosilsa ochiladi: matn maydoni, hisoblagich, tez takliflar.
 * Mobil: matn 16px (iOS yaqinlashtirmasin), tugmalar ≥44px, takliflar o'ralib tushadi (gorizontal skroll yo'q).
 * Mantiq (saqlash, yuborish) CartPage/store'da; bu komponent faqat value/onChange.
 */
export function OrderNote({ value, onChange, t, restaurantName, chips }) {
  const [open, setOpen] = useState(false);
  const areaRef = useRef(null);
  const uid = useId();
  const len = noteLength(value);
  const has = len > 0;

  // Ochilganda fokus; matn uzunligiga qarab balandlik (2–5 qator)
  useEffect(() => {
    const el = areaRef.current;
    if (!open || !el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [open, value]);
  useEffect(() => { if (open) areaRef.current?.focus({ preventScroll: false }); }, [open]);

  return (
    <div className={`onote${open ? ' is-open' : ''}${has ? ' has-value' : ''}`} data-testid="order-note">
      {!open ? (
        <button
          type="button"
          className="onote__row"
          onClick={() => setOpen(true)}
          aria-expanded="false"
          aria-controls={`${uid}-box`}
          data-testid="order-note-toggle"
        >
          <span className="onote__icon"><Icon name={has ? 'edit' : 'messageCircle'} size={17} color="var(--brand)" /></span>
          {has ? (
            <span className="onote__preview" data-testid="order-note-preview">{value}</span>
          ) : (
            <span className="onote__label">
              {t('orderNoteAdd')} <span className="onote__opt">{t('orderNoteOptional')}</span>
            </span>
          )}
          <Icon name="chevronDown" size={16} color="var(--muted)" />
        </button>
      ) : (
        <div className="onote__box" id={`${uid}-box`}>
          <label className="onote__head" htmlFor={`${uid}-ta`}>
            <span className="onote__title">{t('orderNoteTitle')}</span>
            {restaurantName ? <span className="onote__rest">{restaurantName}</span> : null}
          </label>
          <textarea
            id={`${uid}-ta`}
            ref={areaRef}
            className="onote__area"
            rows={2}
            value={value}
            placeholder={t('orderNotePlaceholder')}
            onChange={(e) => onChange(limitTyping(e.target.value))}
            maxLength={NOTE_MAX * 2}
            enterKeyHint="done"
            autoComplete="off"
            data-testid="order-note-input"
          />
          <div className="onote__chips" role="group" aria-label={t('orderNoteQuick')}>
            {chips.map((c) => (
              <button type="button" key={c} className="onote__chip" onClick={() => onChange(appendChip(value, c))}>{c}</button>
            ))}
          </div>
          <div className="onote__foot">
            <span className="onote__hint">{t('orderNoteHint')}</span>
            <span className={`onote__count${len >= NOTE_MAX ? ' is-max' : ''}`} aria-live="polite">{len}/{NOTE_MAX}</span>
          </div>
          <div className="onote__actions">
            {has && (
              <button type="button" className="onote__btn onote__btn--ghost" onClick={() => { onChange(''); setOpen(false); }}>
                {t('orderNoteClear')}
              </button>
            )}
            <button type="button" className="onote__btn onote__btn--ok" onClick={() => setOpen(false)} data-testid="order-note-done">
              <Icon name="check" size={15} color="#fff" /> {t('orderNoteDone')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
