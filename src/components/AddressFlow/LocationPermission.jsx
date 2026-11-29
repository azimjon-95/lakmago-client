import { useEffect, useState } from 'react';
import { Icon } from '@/components/Icon';
import { reverseGeocodeViaYandex, isPrecise, canOpenLocationSettings, openLocationSettings } from '@/lib/location';
import { quickPosition, warmPosition } from '@/lib/quickFix';
import { haptic } from '@/lib/telegram';
import { useT } from '@/i18n';

// 1-bosqich: joylaşuvга ruxsat sŏraş yoki qŏlda kiritiş
// Xato sababi → tarjima kaliti (foydalanuvchiga nima qiliş kerakligi aytiladi)
const ERR_KEY = {
  denied: 'locErrDenied',
  timeout: 'locErrTimeout',
  unavailable: 'locErrUnavailable',
  unsupported: 'locErrUnsupported',
};

export function LocationPermission({ onDetected, onApproximate, onManual, onClose }) {
  const t = useT();
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(null);
  const [errCode, setErrCode] = useState(null);

  /*
   * TEZLIK: ruxsat ALLAQAÇON berilgan bŏlsa (oyna kŏrsatilmaydi), joy şu ekran oçilişi bilan fonda olinadi —
   * mijoz tugmani bosgunça kŏpinça tayyor. Ruxsat berilmagan bŏlsa heç narsa sŏralmaydi (faqat tugma bosilganda).
   */
  useEffect(() => { warmPosition(); }, []);

  const detect = async () => {
    haptic();
    setErr(null);
    setErrCode(null);
    setLoading(true);
    try {
      const pos = await quickPosition();

      /*
       * Joy faqat TAXMINAN aniqlañan bŏlsa (Wi-Fi/tarmoq),
       * mijozni xaritaga yuboramiz — igna ŏşa nuqtada turadi,
       * u uni aniq uyiga suradi. Aniq bŏlsa (GPS) — darhol
       * tafsilotlarga, ortiqça qadamsiz.
       */
      if (!isPrecise(pos) && onApproximate) {
        onApproximate(pos);
        return;
      }

      // Yandex (server proksi) — Ŏzbekiston manzillarini aniqroq va tezroq biladi; işlamasa ŏzi Nominatim'ga ŏtadi
      const addr = await reverseGeocodeViaYandex(pos.lat, pos.lng);
      onDetected({ lat: pos.lat, lng: pos.lng, ...addr });
    } catch (e) {
      setErr(ERR_KEY[e.code] ? t(ERR_KEY[e.code]) : (e.message || t('locErrUnavailable')));
      setErrCode(e.code || null);
    } finally {
      setLoading(false);
    }
  };

  /*
   * ═══ DIZAYN ═══
   *
   * Yuqorida sarlavha, markazda uy rasmi, pastda tugmalar.
   * Rasm çetlari ŞAFFOF (location-hero.webp) — sahifa foni
   * ostidan kŏrinib turadi va rasm alohida "quti" bŏlib
   * ajralib qolmaydi.
   *
   * Uslublar `.locperm` içida — boşqa manzil sahifalariga
   * ta'sir qilmaydi.
   */
  return (
    <div className="locperm">
      {/* Fondagi xira xarita çiziqlari — sahifa bŏşligini tŏldiradi */}
      <div className="locperm__bg" aria-hidden="true" />

      {onClose && (
        <button onClick={onClose} className="locperm__close" aria-label={t('close')}>
          <Icon name="x" size={20} color="var(--ink)" />
        </button>
      )}

      <div className="locperm__head">
        <h2 className="locperm__title">{t('whereToDeliverQuestion')}</h2>
        <p className="locperm__text">{t('locationPermissionHint')}</p>
      </div>

      <div className="locperm__hero">
        <img
          src="/location-hero.webp"
          alt=""
          aria-hidden="true"
          className="locperm__img"
          draggable="false"
        />
      </div>

      {err && (
        <div className="locperm__error" role="alert" data-testid="locperm-error">
          {err}
          {/* Ruxsat rad etilgan: Telegram sozlamalarini oçiş — mijoz ŏzi izlab yurmasin */}
          {errCode === 'denied' && canOpenLocationSettings() && (
            <button type="button" onClick={openLocationSettings} className="locperm__error-btn" data-testid="locperm-settings">
              {t('openLocationSettings')}
            </button>
          )}
        </div>
      )}

      <div className="locperm__actions">
        <button onClick={detect} disabled={loading} className="locperm__btn">
          {loading ? (
            <><span className="spinner spinner--sm" /> {t('detectingLocation')}</>
          ) : (
            <><Icon name="pin" size={20} color="#fff" /> {t('autoDetectLocation')}</>
          )}
        </button>
        <button onClick={onManual} className="locperm__link">
          {t('enterManually')}
        </button>
        {/* Pastdagi bezak çiziği */}
        <div className="locperm__divider" aria-hidden="true"><span /></div>
      </div>
    </div>
  );
}
