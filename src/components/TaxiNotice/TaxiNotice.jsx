import './TaxiNotice.css';

/*
 * «Taksida yetkaziladi» belgisi (admin «Taksi yetkazish» jadvali yonib turganda server `viaTaxi` beradi).
 * Uchta joyda BIR XIL ko'rinadi: savat (variant="cart"), restoran sahifasi (variant="page"), restoran ma'lumoti (variant="sheet").
 */
export function TaxiIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 3.5h4M12 3.5V5.5" />
      <path d="M5.2 11.2 7 6.9A1.6 1.6 0 0 1 8.5 6h7a1.6 1.6 0 0 1 1.5.9l1.8 4.3" />
      <rect x="3.5" y="11.2" width="17" height="6.3" rx="2.2" />
      <path d="M6 17.5v1.9M18 17.5v1.9" />
      <circle cx="7.4" cy="14.3" r=".6" fill="currentColor" stroke="none" />
      <circle cx="16.6" cy="14.3" r=".6" fill="currentColor" stroke="none" />
    </svg>
  );
}

export default function TaxiNotice({ text, sub, variant = 'page' }) {
  if (!text) return null;
  return (
    <div className={`taxi-notice taxi-notice--${variant}`} role="note" data-testid="taxi-notice">
      <span className="taxi-notice__ic"><TaxiIcon size={variant === 'cart' ? 18 : 20} /></span>
      <span className="taxi-notice__txt">
        <b>{text}</b>
        {sub ? <span className="taxi-notice__sub">{sub}</span> : null}
      </span>
    </div>
  );
}
