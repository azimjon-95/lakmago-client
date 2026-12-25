import { useBack } from '@/hooks/useBack';
import { useSyncSection } from '@/hooks/useSyncSection';
import { isStoreRestaurant } from '@/lib/storeKind';
import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Icon } from '@/components/Icon';
import { DishPhoto } from '@/components/DishPhoto';
import { CartBar } from '@/components/CartBar';
import { useCart } from '@/store/cart';
import { useUser } from '@/store/user';
import { api } from '@/api';
import { formatSom } from '@/lib/utils';
import { haptic, shareDish, copyDishLink, hasTelegramBack } from '@/lib/telegram';
import { useOpenStatus, useClosedAlert } from '@/hooks/useOpenStatus';
import { ClosedAlert } from '@/components/ClosedAlert';
import { useT } from '@/i18n';
import './Food.css';

/**
 * Taomning alohida sahifasi.
 *
 * Ulashilgan havola (t.me/bot?startapp=food_<id>) shu yerga
 * olib keladi. Taom backenddan tekshiriladi — frontenddan
 * kelgan ID ga ishonilmaydi.
 */
export function FoodPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const goBack = useBack();
  const addItem = useCart((s) => s.addItem);
  const t = useT();

  const [dish, setDish] = useState(null);
  const [restaurant, setRestaurant] = useState(null);
  // Do'kon taomi bo'lsa — Lokma Market bo'limi (ranglar, pastki menyu, "Назад"); ma'lumot kelguncha tegilmaydi
  useSyncSection(restaurant ? isStoreRestaurant(restaurant) : undefined);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [copied, setCopied] = useState(false);

  const toggleFavorite = useUser((st) => st.toggleFavorite);
  const isFav = useUser((st) =>
    Boolean(st.user.favorites?.dishes?.includes(String(id))));

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);

    api.getDish(id)
      .then(async (d) => {
        if (cancelled) return;
        if (!d || !d._id) {
          setNotFound(true);
          return;
        }
        setDish(d);

        // Restoran ma'lumoti — yetkazish shartlari uchun
        const rid = d.restaurantId || d.restaurant?.id;
        if (rid) {
          try {
            const r = await api.getRestaurant(rid);
            if (!cancelled) setRestaurant(r);
          } catch { /* restoran topilmasa taom baribir ko'rinadi */ }
        }
      })
      .catch(() => { if (!cancelled) setNotFound(true); })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [id]);

  // Ish vaqti — yopiq bo'lsa qo'shib bo'lmaydi
  const { isOpen, alertInfo } = useOpenStatus(restaurant || dish);
  const { closedInfo, showClosed, hideClosed } = useClosedAlert();

  const add = () => {
    haptic();
    if (!isOpen) {
      showClosed({
        name: restaurant?.name || dish?.restaurantName,
        ...alertInfo,
      });
      return;
    }
    const enriched = restaurant
      ? {
          ...dish,
          restaurantName: dish.restaurantName || restaurant.name,
          restaurantTint: restaurant.tint,
          restaurantIcon: restaurant.icon,
          restaurantDeliveryMin: restaurant.deliveryMin,
          restaurantDeliveryMax: restaurant.deliveryMax,
          restaurantDeliveryFee: restaurant.deliveryFee,
          // Naqd qabul qilinadimi — savatda to'lov tanlovi uchun
          restaurantCashEnabled: restaurant?.cashEnabled,
          restaurantFreeDeliveryThreshold: restaurant.freeDeliveryThreshold,
          restaurantMinOrderAmount: restaurant.minOrderAmount,
          restaurantPrepMinutes: restaurant.prepMinutes,
          restaurantServiceFeePercent: restaurant.serviceFeePercent,
          restaurantPickupDiscountPercent: restaurant.pickupDiscountPercent,
          restaurantOpenTime: restaurant.openTime,
          restaurantCloseTime: restaurant.closeTime,
          restaurantWorkingDays: restaurant.workingDays,
        }
      : dish;
    addItem(enriched, quantity, []);
    navigate('/cart');
  };

  const copy = async () => {
    if (await copyDishLink(dish)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  if (loading) {
    return (
      <div className="app-shell food">
        <div className="food-loading">{t('loading')}</div>
      </div>
    );
  }

  if (notFound || !dish) {
    return (
      <div className="app-shell food">
        <div className="food-empty">
          <Icon name="search" size={52} color="var(--muted-2)" />
          <div className="food-empty__title">{t('dishNotFound')}</div>
          <p className="food-empty__hint">
            {t('dishNotFoundHint')}
          </p>
          <button onClick={() => navigate('/')} className="food-empty__btn">
            {t('goHome')}
          </button>
        </div>
      </div>
    );
  }

  const hasDiscount = dish.oldPrice > dish.price;

  return (
    <div className="app-shell food">
      {/* Rasm va tugmalar */}
      <div className="food-photo">
        <DishPhoto dish={dish} fill fit="cover" radius={0} iconSize={72} />

        {!hasTelegramBack() && (
          <button onClick={goBack} className="food-photo__btn food-photo__btn--back">
            <Icon name="arrowLeft" size={20} color="#fff" />
          </button>
        )}

        <div className="food-photo__actions">
          <button onClick={() => { haptic(); toggleFavorite('dish', String(id)); }} className="food-photo__btn">
            <Icon
              name="heart" size={18}
              color={isFav ? 'var(--brand)' : '#fff'}
              style={isFav ? { fill: 'var(--brand)' } : {}}
            />
          </button>
          <button onClick={copy} className="food-photo__btn">
            <Icon name={copied ? 'check' : 'copy'} size={18} color="#fff" />
          </button>
          <button onClick={() => shareDish(dish)} className="food-photo__btn">
            <Icon name="share" size={18} color="#fff" />
          </button>
        </div>

        {hasDiscount && (
          <div className="food-photo__badge">
            −{Math.round((1 - dish.price / dish.oldPrice) * 100)}%
          </div>
        )}
      </div>

      <div className="food-body">
        <div className="food-head">
          <h1 className="food-name">{dish.name}</h1>
          <div className="food-price">
            <span className="food-price__now">{formatSom(dish.price)}</span>
            {hasDiscount && (
              <span className="food-price__old">{formatSom(dish.oldPrice)}</span>
            )}
          </div>
        </div>

        {dish.description && <p className="food-desc">{dish.description}</p>}

        {/* Restoran */}
        {restaurant && (
          <button
            onClick={() => navigate(`/restaurant/${restaurant.id || restaurant._id}`)}
            className="food-rest"
          >
            <Icon name="bag" size={17} color="var(--brand)" />
            <div className="food-rest__body">
              <div className="food-rest__name">{restaurant.name}</div>
              <div className="food-rest__meta">
                {restaurant.deliveryMin}–{restaurant.deliveryMax} daq
                {restaurant.rating > 0 && ` · ★ ${restaurant.rating.toFixed(1)}`}
              </div>
            </div>
            <Icon name="chevronRight" size={18} color="var(--muted)" />
          </button>
        )}

        {/* Og'irlik/hajm va kaloriya */}
        {(dish.weight || dish.volume || dish.calories > 0 || dish.prepMinutes > 0) && (
          <div className="food-facts">
            {dish.weight && (
              <span><Icon name="scale" size={14} color="var(--muted)" /> {dish.weight}</span>
            )}
            {dish.volume && (
              <span><Icon name="scale" size={14} color="var(--muted)" /> {dish.volume}</span>
            )}
            {dish.calories > 0 && (
              <span><Icon name="flame" size={14} color="var(--danger)" /> {dish.calories} {t('calories')}</span>
            )}
            {dish.prepMinutes > 0 && (
              <span><Icon name="clock" size={14} color="var(--muted)" /> {dish.prepMinutes} {t('min')}</span>
            )}
          </div>
        )}

        {/* Ozuqaviy tarkib */}
        {(dish.protein > 0 || dish.fat > 0 || dish.carbs > 0) && (
          <div className="food-nutri">
            {dish.protein > 0 && <Nutri value={dish.protein} label={t('protein')} unit={t('gram')} />}
            {dish.fat > 0 && <Nutri value={dish.fat} label={t('fat')} unit={t('gram')} />}
            {dish.carbs > 0 && <Nutri value={dish.carbs} label={t('carbs')} unit={t('gram')} />}
          </div>
        )}

        {/* Soni va savatga */}
        <div className="food-actions">
          <div className="qty-control">
            <button onClick={() => setQuantity((q) => Math.max(1, q - 1))}>−</button>
            <span>{quantity}</span>
            <button onClick={() => setQuantity((q) => q + 1)}>+</button>
          </div>
          <button onClick={add} className={`food-add ${isOpen ? '' : 'is-closed'}`}>
            Savatga · {formatSom(dish.price * quantity)}
          </button>
        </div>
      </div>

      <CartBar />
      <ClosedAlert info={closedInfo} onClose={hideClosed} />
    </div>
  );
}

function Nutri({ value, label, unit }) {
  return (
    <div className="food-nutri__item">
      <span className="food-nutri__value">{value} {unit}</span>
      <span className="food-nutri__label">{label}</span>
    </div>
  );
}
