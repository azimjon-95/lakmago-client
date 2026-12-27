import { useEffect, useRef } from 'react';
import { LANDING } from '@/config/landing';
import { IcClose, IcPhone, IcTelegram } from './icons';

/** «+998508047844» → «+998 50 804 78 44» */
const pretty = (p) => p.replace(/^(\+998)(\d{2})(\d{3})(\d{2})(\d{2})$/, '$1 $2 $3 $4 $5');

/** Hamkorlik oynasi: native <dialog> — fokus ushlanadi, Esc yopadi, fokus ochgan tugmaga qaytadi. */
export function ContactDialog({ open, onClose, t }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="lnd-contact"
      aria-labelledby="lnd-contact-title"
      onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
    >
      <div className="lnd-contact__box">
        <div className="lnd-contact__head">
          <img src="/brand/lokma-go-icon.png" alt="" width="48" height="48" />
          <button type="button" className="lnd-contact__close" onClick={onClose} aria-label={t('hkClose')}><IcClose /></button>
          <h2 id="lnd-contact-title">{t('hkTitle')}</h2>
          <p>{t('hkDesc')}</p>
        </div>
        <div className="lnd-contact__actions">
          <a className="lnd-contact__call" href={`tel:${LANDING.phone}`}>
            <IcPhone />
            <span><small>{t('hkCall')}</small><strong>{pretty(LANDING.phone)}</strong></span>
          </a>
          <a className="lnd-contact__tg" href={`https://t.me/${LANDING.telegramContact}`} target="_blank" rel="noopener noreferrer">
            <IcTelegram />
            <span><small>{t('hkTg')}</small><strong>@{LANDING.telegramContact}</strong></span>
          </a>
        </div>
      </div>
    </dialog>
  );
}
