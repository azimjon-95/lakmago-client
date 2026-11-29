import { Icon } from './Icon';
import { useSheetDrag } from '@/hooks/useSheetDrag';
import { formatSom, formatSomShort } from '@/lib/utils';
import { deliveryTerms, hasDeliveryTerms } from '@/lib/deliveryInfo';
import { useOpenStatus } from '@/hooks/useOpenStatus';
import { useT } from '@/i18n';
import './cards/RestaurantInfoSheet.css';

/**
 * Restoran ma'lumot oynasi.
 *
 * Avval ikkita alohida oyna bor edi — "iş tartibi" va "xizmat
 * haqi va şartlar". Mijoz uçun bu bitta savol: "şartlar
 * qanday?". Ikkiga bŏliş faqat qidirişni qiyinlaştirardi,
 * ustiga sahifada ikkita alohida havola joy egallardi.
 * Endi hammasi bitta oynada, tartib bilan.
 */
export function RestaurantInfoSheet({ restaurant, onClose }) {
  const t = useT();
  const r = restaurant || {};
  const { isOpen, hoursLabel, nextOpen, offToday, daysLabel, offDaysLabel, manualClosed, closedReason } = useOpenStatus(r);

  /*
   * Yetkaziş şartlari — restoranniñ FAOL rejimiga qarab (lib/deliveryInfo.js).
   * Avval faqat `deliveryFee` kŏrsatilardi: kilometrli restoranda u zaxira
   * narx bŏlgani uçun mijoz notŏğri narxni kŏrardi.
   */
  const terms = deliveryTerms(r);
  const hasFees = hasDeliveryTerms(r)
    || r.minOrderAmount > 0 || r.deliveryMin > 0;

  /*
   * `r.phone` ATAYLAB olib taşlandi — hozirça restoran
   * telefon raqami mijozga umuman kŏrsatilmaydi. Bu tuzatiş
   * FRONTEND darajasida, server allaqaçon bu maydonni
   * qaytarmasa ham: agar eski API javobi keşda qolgan bŏlsa
   * yoki server hali yañilanmagan bŏlsa ham, mijoz telefonni
   * kŏrmasligi kafolatlanadi.
   */
  /*
   * MIJOZGA FAQAT MANZIL KŎRSATILADI.
   *
   * Yuridik nom, yuridik manzil va INN OLIB TASHLANDI. Ular
   * mijoz uçun foydasiz: u ovqat buyurtma qilyapti, hujjat
   * tekshirmayapti. Bundan taşqari uzun yuridik nomlar
   * ("... mas'uliyati çeklañan jamiyati") oynani buzardi.
   *
   * Ma'lumotlar bazada va admin panelda saqlanib qoladi —
   * şartnoma va hisob-kitob uçun ular kerak.
   */
  const hasLegal = Boolean(r.address);

  // Pastga tortib yopiş
  const { dragProps, overlayStyle } = useSheetDrag(onClose);

  return (
    <div className="rinfo-overlay" onClick={onClose} style={overlayStyle}>
      <div className="rinfo-sheet" onClick={(e) => e.stopPropagation()} {...dragProps}>
        <div className="rinfo-sheet__grabber" />
        <button onClick={onClose} className="rinfo-sheet__close" aria-label={t('close')}>
          <Icon name="x" size={18} color="var(--muted)" />
        </button>

        <div className="rinfo-body">
          <h3 className="rinfo-title rinfo-title--left">{r.name || t('restaurantFallback')}</h3>

          {/* Hozirgi holat — eñ kerakli ma'lumot yuqorida */}
          <div className={`rinfo-status ${isOpen ? 'is-open' : 'is-closed'}`}>
            <Icon name="clock" size={16} color={isOpen ? 'var(--success)' : 'var(--danger)'} />
            <span>
              {isOpen ? t('currentlyOpen') : (offToday && !manualClosed ? t('closedToday') : t('currentlyClosed'))}
              {hoursLabel && ` · ${hoursLabel}`}
              {manualClosed && closedReason && ` · ${closedReason}`}
            </span>
          </div>
          {daysLabel && (
            <p className="rinfo-note rinfo-note--tight">
              Iş kunlari: {daysLabel}{offDaysLabel ? ` · Dam olish: ${offDaysLabel}` : ''}
            </p>
          )}
          {!isOpen && nextOpen && (
            <p className="rinfo-note rinfo-note--tight">{nextOpen}</p>
          )}

          {hasFees && (
            <>
              <h4 className="rinfo-title rinfo-title--left rinfo-title--mt">
                {t('serviceFeeAndDeliveryTitle')}
              </h4>
              <div className="rinfo-rows">
                {/*
                  "Xizmat haqi" qatori OLIB TASHLANDI.
                  Mijoz uçun bu çalkaş edi: u savatda baribir
                  yakuniy summani kŏradi, bu yerda esa foiz
                  kŏrsatilib, "yana qança qŏşiladi?" degan
                  savol tuğilardi. Hisob-kitobda ŏzgariş yŏq.
                */}
                <DeliveryRows terms={terms} t={t} />
                <Row
                  label={t('minOrderLabel')}
                  value={r.minOrderAmount > 0 ? formatSom(r.minOrderAmount) : t('unlimited')}
                />
                {r.deliveryMin > 0 && (
                  <Row label={t('deliveryTimeLabel')} value={`${r.deliveryMin}–${r.deliveryMax} ${t('minutesShort')}`} />
                )}
              </div>

              {/*
                Xizmat haqi izohi ham olib taşlandi — u yuqoridagi
                "*" belgisiga havola qilardi, ŏşa qator esa endi
                yŏq. Izohsiz yulduzça mijozni chalğitardi.
              */}
            </>
          )}

          {r.reservationEnabled && r.reservationNote && (
            <>
              <h4 className="rinfo-title rinfo-title--left rinfo-title--mt">{t('tableBookingTitle')}</h4>
              <p className="rinfo-note">{r.reservationNote}</p>
            </>
          )}

          {hasLegal && (
            <>
              <h4 className="rinfo-title rinfo-title--left rinfo-title--mt">{t('establishmentTitle')}</h4>
              <div className="rinfo-rows">
                {r.address && <Row label={t('address')} value={r.address} />}
                {/* Telefon qatori HOZIRÇA olib taşlandi — yuqoridagi izohga qarañ */}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Row({ label, value, free, muted }) {
  return (
    <div className={`rinfo-row ${muted ? 'rinfo-row--muted' : ''}`}>
      <span className="rinfo-row__label">{label}</span>
      <span className={`rinfo-row__value ${free ? 'rinfo-row__value--free' : ''}`}>
        {value}
      </span>
    </div>
  );
}

/*
 * "Yetkazib beriş" qatori + faol rejimni TUŞUNTIRADIGAN pastki qatorlar.
 *
 *   Kilometrga qarab:   1 km gaça — 5 000 sŏm
 *                       Keyin har km uçun +2 000 sŏm
 *                       Masalan, 3 km — 9 000 sŏm
 *                       Masalan, 5 km — 13 000 sŏm
 *   Bitta narx:         15 000 sŏm  (+ "masofadan qat'i nazar")
 *   Bepul / ŏçiq:     Bepul / Mavjud emas
 *
 * Bepul yetkaziş çegarasi va eñ uzoq masofa — ikkala rejimda ham.
 * Kilometrli rejimda oxirida "aniq narx savatda" eslatmasi: mijoz ekrandagi
 * misolni ŏz narxi deb ŏylamasin.
 */
function DeliveryRows({ terms, t }) {
  const title = t('deliveryTabTitle');

  if (terms.mode === 'off') return <Row label={title} value={t('deliveryUnavailable')} />;

  if (terms.mode === 'flat') {
    return (
      <>
        <Row label={title} value={terms.free ? t('free') : formatSom(terms.fee)} free={terms.free} />
        {(terms.threshold > 0 || terms.maxKm > 0 || !terms.free) && (
          <div className="rinfo-sub">
            {!terms.free && <p className="rinfo-sub__note">{t('deliveryFlatNote')}</p>}
            {terms.threshold > 0 && (
              <Row label={t('deliveryFreeFrom', { sum: formatSomShort(terms.threshold) })} value={t('free')} free />
            )}
            {terms.maxKm > 0 && (
              <Row label={t('deliveryMaxKm')} value={t('deliveryMaxKmValue', { km: terms.maxKm })} />
            )}
          </div>
        )}
      </>
    );
  }

  // perKm
  const plus = terms.basePrice > 0 ? '+' : '';
  return (
    <>
      <Row label={title} value={t('deliveryByKm')} />
      <div className="rinfo-sub" data-testid="delivery-terms">
        {terms.freeKm > 0 ? (
          <Row
            label={t('deliveryUpToKm', { km: terms.freeKm })}
            value={terms.basePrice > 0 ? formatSom(terms.basePrice) : t('free')}
            free={terms.basePrice === 0}
          />
        ) : terms.basePrice > 0 ? (
          <Row label={t('deliveryStartPrice')} value={formatSom(terms.basePrice)} />
        ) : null}
        <Row
          label={terms.hasFirstTier ? t('deliveryThenPerKm') : t('deliveryPerKm')}
          value={`${plus}${formatSom(terms.perKm)}`}
        />
        {terms.examples.map((ex) => (
          <Row key={ex.km} label={t('deliveryExampleKm', { km: ex.km })} value={formatSom(ex.price)} muted />
        ))}
        {terms.threshold > 0 && (
          <Row label={t('deliveryFreeFrom', { sum: formatSomShort(terms.threshold) })} value={t('free')} free />
        )}
        {terms.maxKm > 0 && (
          <Row label={t('deliveryMaxKm')} value={t('deliveryMaxKmValue', { km: terms.maxKm })} />
        )}
        <p className="rinfo-sub__note">{t('deliveryExactNote')}</p>
      </div>
    </>
  );
}
