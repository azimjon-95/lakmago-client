import { useEffect, useRef, useState } from 'react';
import { RestaurantBanner } from '@/components/DishPhoto';
import { RestaurantCoverSlider } from './RestaurantCoverSlider';
import { RestaurantCoverGallery } from './RestaurantCoverGallery';
import { lightStatusBarIcons } from '@/lib/statusBar';
import { usePullToGallery } from '@/hooks/usePullToGallery';
import { monogram } from '@/lib/restaurantUi';
import { useClosingCountdown } from '@/hooks/useClosingCountdown';
import './RestaurantHeader.css';

/*
 * RESTORAN / DO'KON SAHIFASI — YAGONA SARLAVHA DIZAYNI (hamma restoranda bir xil).
 *   Muqova (+ orqaga · sevimli)  →  oq varaq: belgi, NOM, tasdiq, tur, holat/ish vaqti
 *   →  statistika kartasi  →  "Stol bron qilish" banneri.
 * Hammasi restoranning O'Z ma'lumotidan (nom, tur, soat, reyting, logoUrl, brandColor, muqova); komponent hammasi uchun BIR XIL
 * (TOTLI, LORUS, ZIYNAT...) — farq faqat brend rangi, logotip, banner va kontent.
 * O'lchamlar RestaurantHeader.css dagi `clamp()` tokenlariga bog'langan (320–768+ px), qat'iy pikselga emas.
 */

const S = ({ children, size = 20, sw = 2, ...p }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>{children}</svg>
);
export const IcoBack = () => <S size={20} sw={2.4}><path d="M19 12H5M11 6l-6 6 6 6" /></S>;
export const IcoHeart = ({ filled }) => <S size={19} sw={2.2} fill={filled ? 'currentColor' : 'none'}><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.5 8 3.3 5 6.4 5c1.9 0 3.5 1 4.3 2.4h.6C12.1 6 13.7 5 15.6 5c3.1 0 4.9 3 3.7 6.3C19.5 15.9 12 20.5 12 20.5z" /></S>;
const IcoPin = () => <S size={16} sw={2}><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.4" /></S>;
const IcoClock = ({ size = 17 }) => <S size={size} sw={2}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></S>;
const IcoChevDown = () => <S size={16} sw={2.4}><path d="M6 9l6 6 6-6" /></S>;
const IcoChevRight = () => <S size={18} sw={2.8}><path d="M9 5l7 7-7 7" /></S>;
const IcoStar = () => <S size={22} sw={2}><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" /></S>;
const IcoNav = () => <S size={22} sw={2}><path d="M12 3l7.5 17.5L12 16l-7.5 4.5z" /></S>;
const IcoInfo = () => <S size={22} sw={2}><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></S>;
const IcoClockBig = () => <IcoClock size={22} />;
const IcoBike = () => <S size={22} sw={2}><circle cx="6" cy="16.5" r="3.2" /><circle cx="18" cy="16.5" r="3.2" /><path d="M6 16.5l3.5-7h5l3.5 7M9.5 9.5L8.5 7H6M14.5 9.5l-1-2.5h2" /></S>;
const IcoGift = () => <S size={22} sw={2}><rect x="3.5" y="8.5" width="17" height="4" rx="1.2" /><path d="M5 12.5V20h14v-7.5M12 8.5V20M12 8.5C10 8.5 7.8 7.7 7.8 6a2 2 0 0 1 3.4-1.4C11.7 5.2 12 6.8 12 8.5zm0 0c2 0 4.2-.8 4.2-2.5a2 2 0 0 0-3.4-1.4C12.3 5.2 12 6.8 12 8.5z" /></S>;
const IcoCalPlus = () => <S size={22} sw={2}><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M8 3v4M16 3v4M3.5 10h17M12 13v5M9.5 15.5h5" /></S>;

const VerifiedBadge = ({ label }) => (
  <svg className="rp-verified" width="22" height="22" viewBox="0 0 24 24" role="img" aria-label={label}>
    <path d="M12 1.8l2.5 1.7 3-.3 1.3 2.7 2.7 1.3-.3 3L22.9 12l-1.7 2.5.3 3-2.7 1.3-1.3 2.7-3-.3L12 22.9l-2.5-1.7-3 .3-1.3-2.7-2.7-1.3.3-3L1.1 12l1.7-2.5-.3-3 2.7-1.3 1.3-2.7 3 .3z" fill="#1FA55B" />
    <path d="M7.6 12.2l3 3 5.8-6.2" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export function RestaurantHero({ restaurant, isFav, onBack, onFav, backLabel, favLabel }) {
  const heroRef = useRef(null);
  const fillRef = useRef(null);
  const [solid, setSolid] = useState(false);   // muqova ekrandan chiqdi → status bar ostida oq fon + qora ikonkalar

  const [gallery, setGallery] = useState(null);  // { index, images } — to'liq ekran galereya
  const coverControl = useRef(null);            // slayder to'ldiradi: joriy rasmdan galereyani ochuvchi funksiya (yo'q bo'lsa null)
  // Sahifa tepada turganda pastga tortish → muqova cho'ziladi, tebranadi; yetarlicha tortilsa galereya (lib/pullToGallery.js)
  usePullToGallery(heroRef, { hasGallery: () => Boolean(coverControl.current), open: () => coverControl.current?.(), disabled: Boolean(gallery) });

  useEffect(() => {
    let raf = 0;
    const check = () => {
      raf = 0;
      const h = heroRef.current;
      if (!h) return;
      const top = fillRef.current?.offsetHeight || 0;     // status bar balandligi (--tg-top-offset)
      const sheet = h.parentElement?.querySelector('.rp-sheet');
      // Muqova joyida TURADI, oq varaq uning ustiga chiqadi. Rasm varaq uni to'liq yopguncha KO'RINIB turadi; oq fon + qora ikonkalar faqat varaqning o'zi status bar chizig'iga yetganda (oldin emas — rasmni "yoqib" yubormasin).
      const sheetTop = sheet ? sheet.getBoundingClientRect().top : h.getBoundingClientRect().bottom;
      setSolid(sheetTop <= 18);   // faqat ikonkalar rangi uchun: varaq status bar ikonkalari ostiga yetganda
      // 0..1 — varaq qancha ko'tarilgan: rasm biroz siljiydi va qorayadi (chuqurlik effekti)
      const span = Math.max(1, h.offsetHeight - top);
      const p = Math.min(1, Math.max(0, 1 - (sheetTop - top) / span));
      h.style.setProperty('--rp-p', p.toFixed(3));
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(check); };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    check();
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); if (raf) cancelAnimationFrame(raf); };
  }, []);

  // Muqova ko'rinib turganda ilovada ikonkalar OQ; solid bo'lsa yoki sahifadan chiqsa — tizim rangi tiklanadi
  useEffect(() => (solid ? undefined : lightStatusBarIcons()), [solid]);

  return (
    <>
      <div className="rp-hero" ref={heroRef}>
        <div className="rp-hero__media">
          <RestaurantBanner restaurant={restaurant} height="100%" fit="contain" />
          {/* Ichki muqova slayderi (≤6 rasm) — hozirgi banner USTIDA; rasm kelmasa shu banner ko'rinib turadi. Bosilsa — galereya */}
          <RestaurantCoverSlider images={restaurant.coverImages} name={restaurant.name} onOpen={(index, images) => setGallery({ index, images })} controlRef={coverControl} />
        </div>
        {/* Tortish belgisi: progress bilan paydo bo'ladi, chegaraga yetganda rangi o'zgaradi */}
        <span className="rp-hero__pull" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" /></svg>
        </span>
        <div className="rp-hero__dim" aria-hidden="true" />
        <div className="rp-hero__shade" aria-hidden="true" />
        <button type="button" className="rp-hbtn rp-hbtn--back" onClick={onBack} aria-label={backLabel}><IcoBack /></button>
        <div className="rp-hero__right">
          <button type="button" className={`rp-hbtn${isFav ? ' is-fav' : ''}`} onClick={onFav} aria-pressed={isFav} aria-label={favLabel}><IcoHeart filled={isFav} /></button>
        </div>
      </div>
      <div className={`rp-statusfill${solid ? ' is-on' : ''}`} ref={fillRef} aria-hidden="true" />
      {gallery && <RestaurantCoverGallery images={gallery.images} startIndex={gallery.index} name={restaurant.name} onClose={() => setGallery(null)} />}
    </>
  );
}

export function RestaurantIdentity({ restaurant, isOpen, offToday, hoursLabel, onHours, t }) {
  const logo = restaurant.logoUrl || restaurant.logo;
  const status = isOpen ? t('restOpenNow') : (offToday ? t('restOffToday') : t('restClosedNow'));
  // Yopilishiga ≤60 daqiqa qolganda (faqat ochiq restoranda) — MM:SS taymer; server vaqti (serverNow) asosida
  const closing = useClosingCountdown(restaurant, isOpen);
  return (
    <div className="rp-id" data-testid="rp-identity">
      <div className="rp-logo" aria-hidden="true">
        {logo && String(logo).startsWith('http')
          ? <img src={logo} alt="" width="88" height="88" loading="lazy" decoding="async" />
          : <span className="rp-logo__mono">{monogram(restaurant.name)}</span>}
      </div>
      <div className="rp-id__main">
        <h1 className="rp-name">
          <span className="rp-name__t">{restaurant.name}</span><VerifiedBadge label={t('restVerified')} />
        </h1>
        {restaurant.cuisine && <div className="rp-cuisine"><IcoPin /><span>{restaurant.cuisine}{Number.isFinite(restaurant.deliveryMin) && Number.isFinite(restaurant.deliveryMax) && restaurant.deliveryMax > 0 ? ` · ${restaurant.deliveryMin}–${restaurant.deliveryMax} ${t('min')}` : ''}</span></div>}
        <div className="rp-pills">
          <span className={`rp-status ${isOpen ? 'is-open' : 'is-closed'}`} data-testid="rp-status"><i />{status}</span>
          {closing && (
            <span className="rp-closing" role="timer" aria-label={`${t('closingIn')} ${closing.label}`} data-testid="rp-closing">
              <IcoClock size={14} /><span>{t('closingIn')}</span><b>{closing.label}</b>
            </span>
          )}
          {hoursLabel && (
            <button type="button" className="rp-hours" onClick={onHours} data-testid="rp-hours">
              <IcoClock /><span>{hoursLabel}</span><IcoChevDown />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Har doim 4 ta TENG ustun (yetkazish · reyting · yo'nalish · shartlar).
 * items: [{ key, tone, icon, value, label, onClick?, disabled? }] — ma'lumot bo'lmasa ustun o'chirilmaydi, xiralashadi (kolonkalar siljimaydi).
 */
export function RestaurantStats({ items }) {
  const ico = { bike: <IcoBike />, gift: <IcoGift />, time: <IcoClockBig />, star: <IcoStar />, nav: <IcoNav />, info: <IcoInfo /> };
  return (
    <div className="rp-stats" data-testid="rp-stats" role="group">
      {items.map((it) => {
        const interactive = Boolean(it.onClick) && !it.disabled;
        const Tag = interactive ? 'button' : 'div';
        return (
          <Tag key={it.key} type={interactive ? 'button' : undefined} className={`rp-stat rp-stat--${it.tone}${it.disabled ? ' is-off' : ''}`} onClick={interactive ? it.onClick : undefined}
            aria-label={`${it.value}, ${it.label}`}>
            <span className="rp-stat__ico">{ico[it.icon]}</span>
            <span className="rp-stat__val">{it.value}</span>
            <span className={`rp-stat__lbl${it.accentLabel ? ' is-accent' : ''}`}>{it.label}</span>
          </Tag>
        );
      })}
    </div>
  );
}

export function ReserveBanner({ label, onClick }) {
  return (
    <button type="button" className="rp-reserve" onClick={onClick} data-testid="rp-reserve" aria-label={label}>
      <picture className="rp-reserve__pic" aria-hidden="true">
        <source srcSet="/restaurant/reserve-table.webp" type="image/webp" />
        <img src="/restaurant/reserve-table.png" width="640" height="413" alt="" loading="lazy" decoding="async" draggable="false" />
      </picture>
      <span className="rp-reserve__label"><IcoCalPlus /><b>{label}</b></span>
      <span className="rp-reserve__go" aria-hidden="true"><IcoChevRight /></span>
    </button>
  );
}
