import { useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueries } from '@tanstack/react-query';
import { Icon } from '@/components/Icon';
import { useCart } from '@/store/cart';
import { useT } from '@/i18n';
import { api } from '@/api';
import { formatSom, formatSomShort } from '@/lib/utils';
import { freeDeliveryPromo } from '@/lib/freeDeliveryPromo';
import './cards/CartBar.css';

/*
 * Savat paneli — BIR XIL dizayn barça bŏlimlarda (Lokma Go, Lokma Market, ...). Rañ bŏlimga qarab: CartBar.css
 * (--cb-accent / --cb-soft, :root[data-section]). Içki tuzilma va ŏlçam hamma joyda aynan bir xil.
 */
export function CartBar() {
  const navigate = useNavigate();
  const t = useT();
  const count = useCart((s) => s.totalCount());
  const total = useCart((s) => s.totalPrice());
  const items = useCart((s) => s.items);
  const restaurantGroups = useCart((s) => s.restaurantGroups);
  const visible = count > 0;

  // Savat paneli kŏriñanda yordam tugmasi yuqoriga kŏçsin (tŏqnashmasin).
  // MUHIM: hook har doim chaqiriladi (early return'dan oldin) — Rules of Hooks.
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--cart-bar-offset', visible ? 'calc(var(--cart-h, 50px) + 8px)' : '0px');
    return () => root.style.setProperty('--cart-bar-offset', '0px');
  }, [visible]);

  /*
   * Bepul yetkaziş çegarasi — HAR RESTORANNIÑ ŎZ sozlamasi (admin: "Bepul yetkaziş
   * çegarasi"). Avval hamma uçun 100 000 qattiq yozilgan edi: çegarasi yŏq restoranda ham
   * "qŏlga kiritildi" chiqardi. Çegara 0/yŏq bŏlsa panel umuman kŏrinmaydi.
   *
   * Savatdagi nusxa eskirgan bŏlişi mumkin va u kilometrli rejim ma'lumotini saqlamaydi —
   * şuniñ uçun jonli restoran sŏraladi (kalit restoran sahifasi bilan bir xil: keş, ortiqça
   * sŏrov yŏq). Javob kelgunça savatdagi nusxa işlatiladi (standart: çegara yŏq → panel yŏq).
   */
  // `items` boğliqligi ATAYLAB: restaurantGroups() store içidan get().items ni ŏqiydi (CartPage ham şunday)
  const groups = useMemo(() => restaurantGroups(), [items, restaurantGroups]); // eslint-disable-line react-hooks/exhaustive-deps
  const ids = useMemo(() => [...new Set(groups.map((g) => g.restaurant.id))], [groups]);
  const live = useQueries({
    queries: ids.map((id) => ({
      queryKey: ['restaurant', id],
      queryFn: ({ signal }) => api.getRestaurant(id, { signal }),
      enabled: visible,
      staleTime: 60_000,   // savat paneli har sahifada turadi — har safar qayta sŏramaydi
    })),
  });
  const fresh = useMemo(() => {
    const map = {};
    live.forEach((q) => { if (q.data?._id) map[String(q.data._id)] = q.data; });
    return map;
  }, [live.map((q) => q.dataUpdatedAt).join(',')]); // eslint-disable-line react-hooks/exhaustive-deps
  const promo = useMemo(() => freeDeliveryPromo(groups, fresh), [groups, fresh]);

  if (!visible) return null;

  return (
    <>
      {/* Fixed panel kontentni yopmasligi uçun joy egallovçi bŏşliq */}
      <div className="cart-bar-spacer" aria-hidden="true" />
      <div className="cart-bar-wrap">
      {/* Bepul yetkaziş progress — FAQAT restoranda çegara belgilañan bŏlsa */}
      {promo && (
        <div className="cart-bar-promo" data-testid="free-delivery-promo">
          {promo.reached ? (
            <span className="cart-bar-promo__free"><Icon name="gift" size={14} color="var(--success)" /> {t('freeDeliveryReached')}</span>
          ) : (
            <span className="cart-bar-promo__text">
              {promo.name ? `${promo.name}: ` : ''}{t('freeDeliveryLeft')} <b>{formatSomShort(promo.remaining)} {t('som')}</b>
            </span>
          )}
          <div className="cart-bar-promo__bar">
            <div className="cart-bar-promo__fill" style={{ width: `${promo.progress}%` }} />
          </div>
        </div>
      )}

      <button onClick={() => navigate('/cart')} className="cart-bar" data-testid="cart-bar">
        <span className="cart-bar__ic">
          <Icon name="shoppingCart" size={22} strokeWidth={2.2} />
          <span className="cart-bar__badge">{count}</span>
        </span>
        <span className="cart-bar__label">{t('goToCart')}</span>
        <span className="cart-bar__div" aria-hidden="true" />
        <span className="cart-bar__total">{formatSom(total)}</span>
        <Icon name="chevronRight" size={18} strokeWidth={2.6} />
      </button>
      </div>
    </>
  );
}
