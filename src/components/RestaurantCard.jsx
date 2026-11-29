import { memo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from './Icon';
import { PHOTO_STYLES } from './DishPhoto';
import { RestaurantBannerFallback } from './RestaurantBannerFallback';
import { formatSomShort } from '@/lib/utils';
import { cardDeliveryLabel } from '@/lib/deliveryInfo';
import { useT } from '@/i18n';
import { isOpenNow, workHoursLabel, isOffToday, workDaysLabel } from '@/lib/workHours';
import { usePrefetchRestaurant } from '@/hooks/queries';
import './cards/RestaurantCard.css';
import { PinBadge } from '@/components/PinBadge';
import { activePin } from '@/lib/restaurantPins';

export const RestaurantCard = memo(function RestaurantCard({ restaurant: r, showPin = false }) {
  // Iş vaqti — har render'da hisoblanadi (vaqt ŏzgaradi)
  // Lokma admini qŏlda yopgan — jadvalga boğliq emas: "Yopiq" + qisqa sabab
  const manual = r.manualClosed === true;
  const reason = manual ? String(r.closedReason || '').trim() : '';
  const hours = manual ? '' : workHoursLabel(r);
  // Server /restaurants javobida iş kunlarini (workingDays) ham
  // hisobga olgan tayyor isOpen keladi — aniq "yopiq" desa unga
  // işonamiz, aks holda mijozniñ ŏz (Toshkent vaqtiga mos)
  // jonli hisobiga tayanamiz.
  const open = manual ? false : r.isOpen === false ? false : isOpenNow(r);
  // Iş kunlari: bugun dam oliş kunimi va qaysi kunlari işlaydi
  const offToday = manual ? false : isOffToday(r);
  const days = manual ? null : workDaysLabel(r);

  const navigate = useNavigate();
  const t = useT();
  const prefetch = usePrefetchRestaurant();
  const rid = r.id || r._id;
  const hasPhoto = (r.images || []).length > 0;
  const photoKey = hasPhoto ? r.images[0] : null;
  const style = photoKey ? PHOTO_STYLES[photoKey] : null;
  /*
   * Yetkaziş yozuvi restoranniñ FAOL rejimiga qarab (lib/deliveryInfo.js).
   * Avval `deliveryFee === 0` "Bepul yetkaziş" deb yozardi — kilometrli
   * restoranda esa bu faqat zaxira narx: mijoz aslida har km uçun tŏlaydi.
   */
  const delivery = cardDeliveryLabel(r);
  const freeDelivery = delivery?.kind === 'free';
  const realImg = r.imageUrl || (r.images && r.images.find((u) => typeof u === 'string' && u.startsWith('http')));
  const optimizedImg = realImg && realImg.includes('/upload/')
    ? realImg.replace('/upload/', '/upload/f_auto,q_auto,w_500,c_fill/')
    : realImg;

  /*
   * ═══ RASM YUKLANMAGUNÇA / UMUMAN BŎLMAGANDA ═══
   *
   * Ikkala holatda ham (rasm yŏq, YOKI bor-u hali yuklanmagan)
   * bir xil RestaurantBannerFallback kŏrsatiladi — qoğoz fon,
   * diagonal nom, yulduzchalar. Rasm kelgaç ustiga yumşoq
   * eriydi (fade-in), fallback esa DOM'dan olib tashlanadi.
   *
   * `imgLoaded` faqat HAQIQIY <img> yuklañandan keyin true
   * bŏladi — brauzer keşidan darhol kelsa ham onLoad baribir
   * işlaydi, şuniñ uçun keşlañan rasmlarda fallback
   * "yopişib qolmaydi".
   */
  const [imgLoaded, setImgLoaded] = useState(false);
  const showFallback = !imgLoaded;

  return (
    <button
      // preview: sahifa server javobini kutmasdan şu ma'lumot bilan darhol çiziladi (hooks/queries.js useRestaurant)
      onClick={() => navigate(`/restaurant/${rid}`, { state: { preview: r } })}
      onMouseEnter={() => prefetch(rid, r)}
      onTouchStart={() => prefetch(rid, r)}
      className="rcard"
    >
      <div className="rcard__banner" style={{ background: style ? style.grad : r.tint }}>
        {optimizedImg && (
          <img
            src={optimizedImg}
            alt={r.name}
            loading="lazy"
            decoding="async"
            onLoad={() => setImgLoaded(true)}
            className={`rcard__img${imgLoaded ? ' is-loaded' : ''}`}
          />
        )}

        {/* Rasm yŏq yoki hali yuklanmagan — umumiy zaxira kŏriniş */}
        {showFallback && <RestaurantBannerFallback name={r.name} />}
        {/* Admin pin qilgan (faol) restoran — burçakda kiçik pin; faqat boş sahifada (showPin) */}
        {showPin && activePin(r) && <PinBadge label={t('pinned')} />}
        {r.discount && <div className="rcard__tag rcard__tag--discount">−{r.discount}%</div>}
        {r.isFresh && !r.discount && <div className="rcard__tag rcard__tag--new">{t('fresh')}</div>}
        {/* Yetkaziş vaqti — banner burçagida (Uzum uslubi) */}
        {(r.deliveryMin > 0 || r.deliveryMax > 0) && (
          <div className="rcard__eta">{r.deliveryMin}–{r.deliveryMax} {t('min')}</div>
        )}
      </div>
      <div className="rcard__body">
        {/* Nom va reytiñ bir qatorda */}
        <div className="rcard__head">
          <div className="rcard__name">{r.name}</div>
          {r.rating > 0 && (
            <div className="rcard__rating">
              <Icon name="star" size={13} color="var(--brand-100)" /> {r.rating.toFixed(1)}
            </div>
          )}
        </div>
        {r.cuisine && <div className="rcard__cuisine">{r.cuisine}</div>}

        {/* Iş vaqti va hozirgi holat */}
        {(hours || days || manual) && (
          <div className="rcard__hours">
            <Icon name="clock" size={12} color={open ? 'var(--success)' : 'var(--danger)'} />
            {hours && <span>{hours}</span>}
            {days && <span className="rcard__days">· {days}</span>}
            <span className={`rcard__status ${open ? 'is-open' : 'is-closed'}`}>
              {open ? 'Oçiq' : (offToday ? 'Bugun işlamaydi' : 'Yopiq')}
            </span>
            {manual && reason && <span className="rcard__reason">{reason}</span>}
          </div>
        )}
        <div className="rcard__meta">
          {r.discount > 0 && (
            <>
              <span className="rcard__promo">
                <Icon name="discount" size={13} color="var(--appetite)" /> Çegirma −{r.discount}%
              </span>
              <span className="rcard__sep" />
            </>
          )}
          {freeDelivery ? (
            <span className="rcard__free"><Icon name="bike" size={13} color="var(--success)" /> {t('freeDelivery')}</span>
          ) : (
            delivery && (
            <span className="rcard__meta-item">
              <Icon name="bike" size={13} color="var(--muted)" />{' '}
              {delivery.kind === 'flat' && `${formatSomShort(delivery.price)} ${t('som')}`}
              {delivery.kind === 'from' && t('deliveryFromShort', { price: formatSomShort(delivery.price) })}
              {delivery.kind === 'freeUpTo' && t('deliveryFreeUpToShort', { km: delivery.km })}
              {delivery.kind === 'perKm' && t('deliveryPerKmShort', { price: formatSomShort(delivery.price) })}
            </span>
          )
          )}
        </div>
      </div>
    </button>
  );
});
