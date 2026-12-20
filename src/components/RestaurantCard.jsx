import { memo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from './Icon';
import { PHOTO_STYLES } from './DishPhoto';
import { RestaurantBannerFallback } from './RestaurantBannerFallback';
import { formatSomShort } from '@/lib/utils';
import { cardDeliveryLabel } from '@/lib/deliveryInfo';
import { useT } from '@/i18n';
import { isOpenNow, workHoursLabel, isOffToday, workDaysLabel } from '@/lib/workHours';
import { serverNow } from '@/hooks/useOpenStatus';
import { useClosingCountdown } from '@/hooks/useClosingCountdown';
import { useUser } from '@/store/user';
import { haptic } from '@/lib/telegram';
import { usePrefetchRestaurant } from '@/hooks/queries';
import './cards/RestaurantCard.css';
import { PinBadge } from '@/components/PinBadge';
import { activePin } from '@/lib/restaurantPins';

export const RestaurantCard = memo(function RestaurantCard({ restaurant: r, showPin = false }) {
  // Ish vaqti — har render'da hisoblanadi (vaqt o'zgaradi)
  // Lokma admini qo'lda yopgan — jadvalga bog'liq emas: "Yopiq" + qisqa sabab
  const manual = r.manualClosed === true;
  const reason = manual ? String(r.closedReason || '').trim() : '';
  const hours = manual ? '' : workHoursLabel(r);
  // Server /restaurants javobida ish kunlarini (workingDays) ham
  // hisobga olgan tayyor isOpen keladi — aniq "yopiq" desa unga
  // ishonamiz, aks holda mijozning o'z (Toshkent vaqtiga mos)
  // jonli hisobiga tayanamiz.
  // Vaqt — server bilan tuzatilgan (serverNow); yopilish daqiqasida karta o'zi "Yopiq" ga o'tadi
  const now = serverNow();
  const open = manual ? false : r.isOpen === false ? false : isOpenNow(r, now);
  // Ish kunlari: bugun dam olish kunimi va qaysi kunlari ishlaydi
  const offToday = manual ? false : isOffToday(r, now);
  // Yopilishiga 60 daqiqadan kam qolsa — "MM:SS" jonli taymer (har sekund); aks holda null
  const closing = useClosingCountdown(r, open);
  const days = manual ? null : workDaysLabel(r);

  const navigate = useNavigate();
  const t = useT();
  const prefetch = usePrefetchRestaurant();
  const rid = r.id || r._id;
  const favId = String(rid || '');
  const isFav = useUser((st) => Boolean(st.user.favorites?.restaurants?.includes(favId)));
  const toggleFavorite = useUser((st) => st.toggleFavorite);
  const goToRestaurant = () => navigate(`/restaurant/${rid}`, { state: { preview: r } });
  const hasPhoto = (r.images || []).length > 0;
  const photoKey = hasPhoto ? r.images[0] : null;
  const style = photoKey ? PHOTO_STYLES[photoKey] : null;
  /*
   * Yetkazish yozuvi restoranning FAOL rejimiga qarab (lib/deliveryInfo.js).
   * Avval `deliveryFee === 0` "Bepul yetkazish" deb yozardi — kilometrli
   * restoranda esa bu faqat zaxira narx: mijoz aslida har km uchun to'laydi.
   */
  const delivery = cardDeliveryLabel(r);
  const freeDelivery = delivery?.kind === 'free';
  const realImg = r.imageUrl || (r.images && r.images.find((u) => typeof u === 'string' && u.startsWith('http')));
  const optimizedImg = realImg && realImg.includes('/upload/')
    ? realImg.replace('/upload/', '/upload/f_auto,q_auto,w_500,c_fill/')
    : realImg;

  /*
   * ═══ RASM YUKLANMAGUNCHA / UMUMAN BO'LMAGANDA ═══
   *
   * Ikkala holatda ham (rasm yo'q, YOKI bor-u hali yuklanmagan)
   * bir xil RestaurantBannerFallback ko'rsatiladi — qog'oz fon,
   * diagonal nom, yulduzchalar. Rasm kelgach ustiga yumshoq
   * eriydi (fade-in), fallback esa DOM'dan olib tashlanadi.
   *
   * `imgLoaded` faqat HAQIQIY <img> yuklangandan keyin true
   * bo'ladi — brauzer keshidan darhol kelsa ham onLoad baribir
   * ishlaydi, shuning uchun keshlangan rasmlarda fallback
   * "yopishib qolmaydi".
   */
  const [imgLoaded, setImgLoaded] = useState(false);
  const showFallback = !imgLoaded;

  return (
    <div
      role="link"
      tabIndex={0}
      // preview: sahifa server javobini kutmasdan shu ma'lumot bilan darhol chiziladi (hooks/queries.js useRestaurant)
      onClick={() => navigate(`/restaurant/${rid}`, { state: { preview: r } })}
      onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); goToRestaurant(); } }}
      onMouseEnter={() => prefetch(rid, r)}
      onTouchStart={() => prefetch(rid, r)}
      className={`rcard${open ? '' : ' is-closed'}`}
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

        {/* Rasm yo'q yoki hali yuklanmagan — umumiy zaxira ko'rinish */}
        {showFallback && <RestaurantBannerFallback name={r.name} />}
        {/* Admin pin qilgan (faol) restoran — burchakda kichik pin; faqat bosh sahifada (showPin) */}
        {showPin && activePin(r) && <PinBadge label={t('pinned')} />}
        {/* Yetkazish vaqti — chap yuqorida sariq belgi */}
        {(r.deliveryMin > 0 || r.deliveryMax > 0) && (
          <div className="rcard__eta">
            <Icon name="bike" size={15} color="currentColor" />
            {r.deliveryMin}–{r.deliveryMax} {t('min')}
          </div>
        )}
        {/* Sevimli — o'ng yuqorida (karta bosilishiga xalaqit bermaydi) */}
        <button
          type="button"
          className={`rcard__fav${isFav ? ' is-on' : ''}`}
          aria-pressed={isFav}
          aria-label={t('favoritesTitle')}
          onClick={(e) => { e.stopPropagation(); haptic(); toggleFavorite('restaurant', favId); }}
          onKeyDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
        >
          <Icon name="heart" size={20} color="currentColor" style={isFav ? { fill: 'currentColor' } : undefined} />
        </button>
      </div>

      <div className="rcard__body">
        {/* 1-qator: nom */}
        <div className="rcard__name">{r.name}</div>
        {/* 2-qator: kategoriya / taom turlari */}
        {r.cuisine && (
          <div className="rcard__cuisine">
            <Icon name="utensils" size={14} color="var(--muted)" />
            <span>{r.cuisine}</span>
          </div>
        )}

        {/* 3-qator: reyting · ish vaqti · yopilish taymeri / holat */}
        {(r.rating > 0 || hours || days || manual) && (
          <div className="rcard__hours">
            {r.rating > 0 && (
              <span className="rcard__rating">
                <Icon name="star" size={15} color="#FFB800" style={{ fill: '#FFB800' }} />
                {r.rating.toFixed(1)}
                {r.reviewCount > 0 && <span className="rcard__reviews">({r.reviewCount})</span>}
              </span>
            )}
            {r.rating > 0 && (hours || days || manual) && <span className="rcard__vsep" aria-hidden="true" />}
            {(hours || days || manual) && (
              <>
                {hours && (
                  <span className="rcard__time">
                    <Icon name="clock" size={14} color={open ? 'var(--muted)' : 'var(--danger)'} />
                    {hours}
                  </span>
                )}
                {days && <span className="rcard__days">· {days}</span>}
                {closing ? (
                  <>
                    <span className="rcard__vsep" aria-hidden="true" />
                    <span className="rcard__closing" role="timer" aria-label={`${t('closingIn')} ${closing.label}`}>
                      <Icon name="clock" size={14} color="currentColor" />
                      {t('closingIn')} <span className="rcard__closing-time">{closing.label}</span>
                    </span>
                  </>
                ) : !open && (
                  <span className="rcard__status is-closed">
                    {offToday ? 'Bugun ishlamaydi' : 'Yopiq'}
                  </span>
                )}
                {manual && reason && <span className="rcard__reason">{reason}</span>}
              </>
            )}
          </div>
        )}

        {/* 4-qator: chegirma va yetkazish narxi */}
        <div className="rcard__meta">
          {r.discount > 0 && (
            <>
              <span className="rcard__promo">
                <Icon name="discount" size={14} color="var(--appetite)" /> Chegirma −{r.discount}%
              </span>
              <span className="rcard__sep" />
            </>
          )}
          {freeDelivery ? (
            <span className="rcard__free"><Icon name="bike" size={14} color="var(--success)" /> {t('freeDelivery')}</span>
          ) : (
            delivery && (
            <span className="rcard__meta-item">
              <Icon name="bike" size={14} color="var(--muted)" />{' '}
              {delivery.kind === 'flat' && `${formatSomShort(delivery.price)} ${t('som')}`}
              {delivery.kind === 'from' && t('deliveryFromShort', { price: formatSomShort(delivery.price) })}
              {delivery.kind === 'freeUpTo' && t('deliveryFreeUpToShort', { km: delivery.km })}
              {delivery.kind === 'perKm' && t('deliveryPerKmShort', { price: formatSomShort(delivery.price) })}
            </span>
          )
          )}
        </div>
      </div>
    </div>
  );
});
