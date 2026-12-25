import { memo, useCallback, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '@/components/Icon';
import { IcoClock, IcoStarGold } from '@/components/RestaurantPage/RestaurantHeader';
import { useClosingCountdown } from '@/hooks/useClosingCountdown';
import { useCart } from '@/store/cart';
import { useT } from '@/i18n';
import { isNativeApp } from '@/lib/clientInfo';
import { haptic, restoreTelegramHeaderTone, setTelegramHeaderTone, hasTelegramBack } from '@/lib/telegram';
import { fitLabel } from '@/lib/storeMosaic';
import { storeCheckoutState } from '@/lib/storeCheckout';
import { formatSom } from '@/lib/utils';
import basketUrl from '@/assets/store-page/basket.webp';
import leavesUrl from '@/assets/store-page/leaves.webp';
import './StorePage.css';

/*
 * ═══ DO'KON SAHIFASI — Telegram, iOS va Android uchun BITTA dizayn ═══
 * Uch qatlam: StoreTopBar (qotirilgan) · kontent (sahifa skrolli) · StoreCheckout (qotirilgan).
 * Hamma o'lcham namuna birligida (--u = kenglik / 853, StorePage.css) — har ekranda kompozitsiya bir xil. Nom, reyting, soat — do'konning o'zidan.
 * Platformalar orasidagi YAGONA farq — orqaga tugmasi matni.
 */
const S = ({ children, sw = 2.4, ...p }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>{children}</svg>
);

/** Doim ko'rinadigan orqaga · sevimli · ulashish */
export function StoreTopBar({ isFav, onBack, onFav, onShare, backLabel, favLabel, shareLabel }) {
  const ref = useRef(null);
  const busyUntil = useRef(0);
  // Tez-tez bosilganda ikki marta orqaga ketmaydi
  const back = useCallback(() => {
    const now = Date.now();
    if (now < busyUntil.current) return;
    busyUntil.current = now + 500;
    onBack();
  }, [onBack]);
  // Skrollda tugmalar ortiga yumshoq oq parda (soat/antenna o'qilsin). Klass to'g'ridan-to'g'ri DOM'da — React qayta chizmaydi
  useEffect(() => {
    let on = false;
    const check = () => { const next = window.scrollY > 12; if (next !== on) { on = next; ref.current?.classList.toggle('is-scrolled', on); } };
    window.addEventListener('scroll', check, { passive: true });
    check();
    return () => window.removeEventListener('scroll', check);
  }, []);
  // Sahifa tepasi oq: Telegram soat/antennani qora chizsin (Market bo'limi sarlavhasi yashil — u oq chizardi)
  useEffect(() => { setTelegramHeaderTone('#FFFFFF'); return restoreTelegramHeaderTone; }, []);
  return (
    <div className="sp-top" ref={ref} data-testid="store-topbar">
      {!hasTelegramBack() && (
        <button type="button" className="sp-btn sp-btn--back" onClick={back} data-testid="store-back">
          <S sw={3.4}><path d="M15 5l-7 7 7 7" /></S><span>{isNativeApp() ? backLabel : 'Назад'}</span>
        </button>
      )}
      <div className="sp-top__right">
        <button type="button" className={`sp-btn sp-btn--ic${isFav ? ' is-fav' : ''}`} onClick={onFav} aria-pressed={isFav} aria-label={favLabel}>
          <S sw={2.5} fill={isFav ? 'currentColor' : 'none'}><path d="M12 20.3C7 16.4 3 13 3 8.8 3 6.1 5 4.2 7.5 4.2c1.8 0 3.5 1 4.5 2.7 1-1.7 2.7-2.7 4.5-2.7C19 4.2 21 6.1 21 8.8c0 4.2-4 7.6-9 11.5z" /></S>
        </button>
        <button type="button" className="sp-btn sp-btn--ic" onClick={onShare} aria-label={shareLabel}>
          <S sw={2.5}><path d="M12 15V3M7.6 7L12 2.8 16.4 7M7.5 10.5H4v8.7A1.8 1.8 0 0 0 5.8 21h12.4a1.8 1.8 0 0 0 1.8-1.8v-8.7h-3.5" /></S>
        </button>
      </div>
    </div>
  );
}

/** Orqa fon: yashil to'lqin va savat ostidagi yorug'lik */
const Glow = memo(function Glow() {
  return (
    <svg className="sp-glow" viewBox="0 0 853 473" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="sp-g1" x1="0.75" y1="0" x2="0.55" y2="1"><stop offset="0" stopColor="#F4FBF1" /><stop offset="0.45" stopColor="#E9F7E2" /><stop offset="0.85" stopColor="#E3F4D8" /><stop offset="1" stopColor="#E3F4D8" stopOpacity="0" /></linearGradient>
        <linearGradient id="sp-g3" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" /><stop offset="0.85" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <linearGradient id="sp-g4" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset="0.95" stopColor="#fff" /></linearGradient>
        <radialGradient id="sp-g2"><stop offset="0" stopColor="#93C250" stopOpacity="0.85" /><stop offset="0.5" stopColor="#A9D272" stopOpacity="0.45" /><stop offset="1" stopColor="#CBE7AE" stopOpacity="0" /></radialGradient>
      </defs>
      <path d="M430 130C500 105 520 50 590 24C660 0 740 8 853 60V400H430z" fill="url(#sp-g1)" />
      <rect x="425" y="0" width="220" height="410" fill="url(#sp-g3)" />
      <rect x="425" y="290" width="428" height="112" fill="url(#sp-g4)" />
      <ellipse cx="690" cy="335" rx="320" ry="68" fill="url(#sp-g2)" />
    </svg>
  );
});

const NAME_W = 418;   // belgi (✓) uchun joy qoldirilgan
/** Nom o'lchami: sig'sa bitta qatorda (kichrayib), bo'lmasa ikki qator */
export function fitStoreName(name) {
  const s = String(name || '');
  const em = s === s.toUpperCase() ? 0.7 : 0.6;
  const one = Math.min(48, NAME_W / Math.max(1, s.length * em));
  return one >= 30 ? Math.round(one * 10) / 10 : fitLabel(s, NAME_W, 38).fs;
}

export function StoreHeader({ restaurant, isOpen, offToday, hoursLabel, onInfo, onReviews }) {
  const t = useT();
  const closing = useClosingCountdown(restaurant, isOpen);
  const rating = Number(restaurant.rating) || 0;
  const reviews = Number(restaurant.reviewCount) || 0;
  const status = isOpen ? t('restOpenShort') : (offToday ? t('restOffToday') : t('restClosedNow'));
  return (
    <header className="sp-head" data-testid="store-header">
      <Glow />
      <img className="sp-head__basket" src={basketUrl} alt="" width="407" height="264" decoding="async" fetchpriority="high" draggable="false" />
      <div className="sp-head__main">
        <h1 className="sp-name" style={{ fontSize: `calc(${fitStoreName(restaurant.name)} * var(--u))` }}>
          <span>{restaurant.name}{'\u00A0'}
            <svg className="sp-verified" viewBox="0 0 24 24" role="img" aria-label={t('restVerified')}>
              <path d="M12 1.2l2.7 2 3.3-.3 1.2 3.1 2.9 1.6-.6 3.3 1.5 3-2.5 2.2-.4 3.3-3.3.6-2.2 2.5-3.1-1.3-3 1.3-2.2-2.5-3.3-.6-.4-3.3L1 13.9l1.5-3-.6-3.3 2.9-1.6L6 2.9l3.3.3z" fill="#12A312" />
              <path d="M7.4 12.200l3.200 3.200 6-6.500" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </h1>
        <button type="button" className="sp-rating" onClick={onReviews} data-testid="store-rating">
          <span className="sp-rating__star"><IcoStarGold /></span>
          <b>{rating > 0 ? rating.toFixed(1) : t('restNoRating')}</b>
          {reviews > 0 && <span className="sp-rating__n">{t('storeRatingsN', { n: reviews.toLocaleString('ru-RU') })}</span>}
        </button>
        <div className="sp-pills">
          <span className={`sp-pill sp-pill--status${isOpen ? '' : ' is-closed'}`} data-testid="store-status"><i />{status}</span>
          <button type="button" className="sp-pill sp-pill--hours" onClick={onInfo} data-testid="store-hours"><IcoClock /><span>{hoursLabel || t('termsLabel')}</span></button>
          {closing && <span className="sp-pill sp-pill--closing" role="timer" aria-label={`${t('closingIn')} ${closing.label}`}>{t('closingIn')} <b>{closing.label}</b></span>}
        </div>
      </div>
    </header>
  );
}

export const StoreCatsTitle = memo(function StoreCatsTitle({ title }) {
  return (
    <div className="sp-title">
      <img src={leavesUrl} alt="" width="92" height="70" decoding="async" draggable="false" />
      <h2>{title}</h2>
      <svg viewBox="0 0 438 34" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="sp-sw" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#5DB52C" /><stop offset="0.5" stopColor="#1E8A17" /><stop offset="1" stopColor="#0E6B12" /></linearGradient></defs>
        <path d="M0 27C60 4 130 4 200 15C290 29 370 22 438 0C375 31 290 41 200 27C130 15 60 12 0 27z" fill="url(#sp-sw)" />
      </svg>
    </div>
  );
});

/** Doimiy pastki panel: minimal buyurtma + savatga o'tish (summaga yetmaguncha qulflangan) */
export function StoreCheckout({ restaurantId, minOrder, nearMin, pending = false }) {
  const t = useT();
  const navigate = useNavigate();
  const items = useCart((s) => s.items);
  const st = storeCheckoutState({ items, restaurantId, minOrder, nearMin });
  const ready = st.ready && !pending;
  const toCart = () => { haptic(); navigate('/cart'); };
  return (
    <>
      <div className="sp-checkout-space" aria-hidden="true" />
      <div className="sp-checkout" data-testid="store-checkout">
        <div className="sp-checkout__box">
          {/* Belgi: savatda narsa bo'lsa doim ochiladi — mijoz qulf paytida ham savatini ko'ra/o'zgartira olsin */}
          <button type="button" className="sp-checkout__info" onClick={toCart} disabled={st.count === 0} data-testid="store-cart-peek">
            <span className="sp-checkout__cart">
              <S sw={2.3}><path d="M1.5 3h2.700a1 1 0 0 1 1 .8L7.600 15.500a1.6 1.6 0 0 0 1.6 1.300h9.400M5.800 6.500h15.900a.6.600 0 0 1 .6.700l-1.400 6.200a1.400 1.400 0 0 1-1.300 1.100L7.400 15" /><circle cx="9.200" cy="20.300" r="1.5" /><circle cx="18.300" cy="20.300" r="1.5" /></S>
              {st.count > 0 && <i data-testid="store-cart-count">{st.count > 99 ? '99+' : st.count}</i>}
            </span>
            <span className="sp-checkout__txt">
              <span>{t('minOrderLabel')}</span>
              <b>{pending ? '…' : st.min > 0 ? formatSom(st.min) : t('unlimited')}</b>
            </span>
          </button>
          <span className="sp-checkout__div" aria-hidden="true" />
          <button type="button" className={`sp-checkout__go${ready ? ' is-ready' : ''}`} onClick={toCart} disabled={!ready} data-testid="store-checkout-go">
            {ready
              ? <Icon name="shoppingCart" size={24} strokeWidth={2.3} />
              : <S sw={2.4}><rect x="4" y="10" width="16" height="11.5" rx="2.500" /><path d="M7.500 10V7a4.500 4.500 0 0 1 9 0v3" /><path d="M12 14.500v2.500" /></S>}
            <span>{t('goToCart')}</span>
          </button>
        </div>
      </div>
    </>
  );
}
