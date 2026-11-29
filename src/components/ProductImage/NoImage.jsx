import { Icon } from '@/components/Icon';
import './NoImage.css';

/*
 * "RASM YŎQ" — mahsulot rasmi bŏlmasa yoki Cloudinary'dan yuklanmasa (xato / internet uzilişi) şu belgi kŏrinadi.
 * Bŏş joy emas: kulrañ fon, rasm belgisi va "Rasm yŏq" matni (ekran ŏquvçi uçun aria-label ham şu).
 * `compact` — kiçik karta/slayder uçun (faqat ikonka + matn kiçik).
 */
export function NoImage({ compact = false, label = "Rasm yŏq", className = '' }) {
  return (
    <div className={`noimg${compact ? ' noimg--compact' : ''} ${className}`.trim()} role="img" aria-label={label} data-testid="no-image">
      <Icon name="camera" size={compact ? 18 : 28} color="#9AA6A0" strokeWidth={1.8} />
      <span className="noimg__text">{label}</span>
    </div>
  );
}
