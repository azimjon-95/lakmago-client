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
export const IcoShare = () => <S size={19} sw={2.2}><path d="M12 15V3.5M8 7l4-4 4 4M5 12v6.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V12" /></S>;
const IcoPin = () => <S size={16} sw={2}><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.4" /></S>;
const IcoClock = ({ size = 17 }) => <S size={size} sw={2}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></S>;
const IcoChevRight = () => <S size={18} sw={2.8}><path d="M9 5l7 7-7 7" /></S>;
/* Statistika ikonkalari — gradient, soya va tafsilotli (real ko'rinish), doira fonsiz.
 * Gradient id'lari `rpg-` prefiksli: bir sahifada bir necha marta chizilsa ham bir xil ta'rif. */
const SV = ({ children }) => <svg width="34" height="34" viewBox="0 0 40 40" fill="none" aria-hidden="true">{children}</svg>;
const Shadow = ({ w = 14 }) => <ellipse cx="20" cy="36" rx={w} ry="1.7" fill="#0B1F12" opacity="0.14" />;
const Wheel = ({ cx, cy, r = 4.6 }) => (
  <g>
    <circle cx={cx} cy={cy} r={r} fill="#262A31" />
    <circle cx={cx} cy={cy} r={r * 0.55} fill="url(#rpg-rim)" />
    <circle cx={cx} cy={cy} r={r * 0.2} fill="#5B6370" />
  </g>
);
const Defs = () => (
  <defs>
    <linearGradient id="rpg-or" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFBE3D" /><stop offset="1" stopColor="#F26B0F" /></linearGradient>
    <linearGradient id="rpg-gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3BD58A" /><stop offset="1" stopColor="#0F8C47" /></linearGradient>
    <linearGradient id="rpg-gr2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#25B86C" /><stop offset="1" stopColor="#0B7A3B" /></linearGradient>
    <linearGradient id="rpg-gold" x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0" stopColor="#FFE680" /><stop offset="0.55" stopColor="#FBBF24" /><stop offset="1" stopColor="#E58E00" /></linearGradient>
    <linearGradient id="rpg-bl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5C9BFF" /><stop offset="1" stopColor="#2358D8" /></linearGradient>
    <linearGradient id="rpg-paper" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#E4EDFF" /></linearGradient>
    <radialGradient id="rpg-rim" cx="0.4" cy="0.35" r="0.8"><stop offset="0" stopColor="#F2F5F9" /><stop offset="1" stopColor="#AEB6C2" /></radialGradient>
  </defs>
);
const IcoScooter = () => (
  <SV>
    <Defs /><Shadow w={15} />
    {/* orqa quti */}
    <rect x="3.5" y="9.5" width="13" height="11.5" rx="2.4" fill="url(#rpg-or)" />
    <path d="M3.5 14.2h13" stroke="#fff" strokeOpacity="0.55" strokeWidth="1.1" />
    <rect x="8.2" y="16" width="3.6" height="1.8" rx="0.9" fill="#fff" fillOpacity="0.8" />
    {/* o'rindiq va kuzov */}
    <rect x="13" y="17" width="11.5" height="4" rx="2" fill="#2F343C" />
    <path d="M10.5 22h15.6c1.5 0 2.8-.9 3.3-2.3l1.4-3.9 2.7 1.2-1.9 5.6c-.7 1.9-2.4 3.1-4.4 3.1H10.5z" fill="url(#rpg-or)" />
    <path d="M12 23.2h14" stroke="#fff" strokeOpacity="0.35" strokeWidth="1" strokeLinecap="round" />
    {/* rul va old oyna */}
    <path d="M30.6 15.6l-2-7.2h-3.2" stroke="#2F343C" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M30 9.2h2.6" stroke="#2F343C" strokeWidth="2.2" strokeLinecap="round" />
    <circle cx="33.6" cy="18.6" r="1.4" fill="#FFF3B0" />
    {/* g'ildiraklar */}
    <Wheel cx="9" cy="30.4" /><Wheel cx="30.8" cy="30.4" />
    <path d="M26.2 29.2a5 5 0 0 1 9.2 0" stroke="#D95A07" strokeWidth="1.6" strokeLinecap="round" />
  </SV>
);
const IcoTruckFree = () => (
  <SV>
    <Defs /><Shadow w={16} />
    {/* yuk bo'limi */}
    <rect x="1.8" y="9" width="21.6" height="19" rx="2.6" fill="url(#rpg-gr)" />
    <rect x="1.8" y="9" width="21.6" height="5" rx="2.6" fill="#fff" fillOpacity="0.16" />
    <text x="12.6" y="22.6" textAnchor="middle" fontSize="6.6" fontWeight="900" fill="#fff" fontFamily="Arial Black, Arial, sans-serif" letterSpacing="0.2">FREE</text>
    {/* kabina */}
    <path d="M23.4 13.6h6.6c.9 0 1.7.5 2.2 1.2l4.4 6.3c.3.4.4.9.4 1.4V28H23.4z" fill="url(#rpg-gr2)" />
    <path d="M25.6 15.8h4l3.3 4.8h-7.3z" fill="#D8F1FF" />
    <path d="M25.6 15.8h4l.9 1.3h-4.9z" fill="#fff" fillOpacity="0.7" />
    <rect x="35.6" y="23.4" width="2.2" height="2.2" rx="0.8" fill="#FFE27A" />
    <rect x="1.8" y="27" width="36" height="2.2" rx="1" fill="#0B6B33" />
    <Wheel cx="10" cy="29.4" r="4.2" /><Wheel cx="30" cy="29.4" r="4.2" />
  </SV>
);
const IcoStarGold = () => (
  <SV>
    <Defs /><Shadow w={11} />
    <path d="M20 3.6l4.9 10 11 1.6-8 7.7 1.9 10.9-9.8-5.2-9.8 5.2 1.9-10.9-8-7.7 11-1.6z" fill="url(#rpg-gold)" stroke="#D98200" strokeWidth="1" strokeLinejoin="round" />
    <path d="M20 3.6l4.9 10-4.9 1.8-4.9-1.8z" fill="#fff" fillOpacity="0.45" />
    <path d="M20 15.4l-4.9-1.8-11 1.6 8 7.7z" fill="#fff" fillOpacity="0.18" />
    <path d="M20 29.4l9.8 5.2-1.9-10.9L20 15.4z" fill="#B96A00" fillOpacity="0.18" />
  </SV>
);
const IcoInfoDoc = () => (
  /* Shartlar: klipbord (yog'och taxta + metall qisqich), qog'ozda yashil belgilar va muhr */
  <SV>
    <Defs /><Shadow w={12} />
    <defs>
      <linearGradient id="rpg-board" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#E9A55B" /><stop offset="1" stopColor="#B96F2A" /></linearGradient>
      <linearGradient id="rpg-clip" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F4F6FA" /><stop offset="1" stopColor="#98A2B3" /></linearGradient>
      <linearGradient id="rpg-sheet" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#EAF0FB" /></linearGradient>
    </defs>
    <rect x="7" y="5.6" width="26" height="30" rx="3.6" fill="url(#rpg-board)" stroke="#9A5A1E" strokeWidth="1" />
    <rect x="10" y="10" width="20" height="23.4" rx="1.8" fill="url(#rpg-sheet)" stroke="#C9D6EE" strokeWidth="0.8" />
    <path d="M13 17.6l1.6 1.7 3-3.4" stroke="#1FA55B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    <rect x="20" y="16.6" width="7.4" height="1.9" rx="0.95" fill="#9DB6E8" />
    <path d="M13 24.2l1.6 1.7 3-3.4" stroke="#1FA55B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    <rect x="20" y="23.2" width="7.4" height="1.9" rx="0.95" fill="#9DB6E8" />
    <rect x="13" y="29" width="14.4" height="1.9" rx="0.95" fill="#C7D6F2" />
    <path d="M14.2 5.2h11.6a1.6 1.6 0 0 1 1.6 1.6v2.2a1.2 1.2 0 0 1-1.2 1.2H13.8a1.2 1.2 0 0 1-1.2-1.2V6.8a1.6 1.6 0 0 1 1.6-1.6z" fill="url(#rpg-clip)" stroke="#7C8798" strokeWidth="0.9" />
    <circle cx="20" cy="4.6" r="2" fill="url(#rpg-clip)" stroke="#7C8798" strokeWidth="0.9" />
    <circle cx="20" cy="4.6" r="0.7" fill="#586274" />
    <path d="M13.6 6.4h12.8" stroke="#fff" strokeOpacity="0.8" strokeWidth="0.9" strokeLinecap="round" />
  </SV>
);
const IcoPinGreen = () => (
  /* Yo'nalish: buklangan xarita, punktir yo'l va yaltiroq qizil belgi */
  <SV>
    <Defs /><Shadow w={14} />
    <defs>
      <linearGradient id="rpg-map1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#E8F5D5" /><stop offset="1" stopColor="#C9E6A8" /></linearGradient>
      <linearGradient id="rpg-map2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFF3D1" /><stop offset="1" stopColor="#F5DC9B" /></linearGradient>
      <linearGradient id="rpg-map3" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#D5ECFA" /><stop offset="1" stopColor="#A9D3EE" /></linearGradient>
      <linearGradient id="rpg-pinred" x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0" stopColor="#FF7A6B" /><stop offset="1" stopColor="#D61F2C" /></linearGradient>
    </defs>
    <path d="M3.5 12.2l9-3.2v22.6l-9 3.2z" fill="url(#rpg-map1)" stroke="#9CC27B" strokeWidth="0.9" strokeLinejoin="round" />
    <path d="M12.5 9l15 3.2v22.6l-15-3.2z" fill="url(#rpg-map2)" stroke="#D9B867" strokeWidth="0.9" strokeLinejoin="round" />
    <path d="M27.5 12.2l9-3.2v22.6l-9 3.2z" fill="url(#rpg-map3)" stroke="#7DB3D6" strokeWidth="0.9" strokeLinejoin="round" />
    <path d="M6 28c3-5 5-1 8-5s4-3 7-6" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="0.1 3.1" opacity="0.95" />
    <ellipse cx="22" cy="31.4" rx="4.6" ry="1.3" fill="#7A1017" opacity="0.28" />
    <path d="M22 31s-7.4-6.3-7.4-12.2a7.4 7.4 0 0 1 14.8 0C29.4 24.7 22 31 22 31z" fill="url(#rpg-pinred)" stroke="#A3121D" strokeWidth="0.9" />
    <path d="M16.9 14.6a5.9 5.9 0 0 1 5.2-3.2" stroke="#fff" strokeOpacity="0.6" strokeWidth="1.5" strokeLinecap="round" />
    <circle cx="22" cy="18.6" r="3" fill="#fff" />
    <circle cx="22" cy="18.6" r="1.3" fill="#B3161F" />
  </SV>
);
const IcoBasket = () => <S size={18} sw={2}><path d="M4 9h16l-1.4 10.2A2 2 0 0 1 16.6 21H7.4a2 2 0 0 1-2-1.8L4 9zM8 9l3-5M16 9l-3-5" /></S>;
const IcoCalPlus = () => <S size={22} sw={2}><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M8 3v4M16 3v4M3.5 10h17M12 13v5M9.5 15.5h5" /></S>;

const VerifiedBadge = ({ label }) => (
  <svg className="rp-verified" width="22" height="22" viewBox="0 0 24 24" role="img" aria-label={label}>
    <path d="M12 1.8l2.5 1.7 3-.3 1.3 2.7 2.7 1.3-.3 3L22.9 12l-1.7 2.5.3 3-2.7 1.3-1.3 2.7-3-.3L12 22.9l-2.5-1.7-3 .3-1.3-2.7-2.7-1.3.3-3L1.1 12l1.7-2.5-.3-3 2.7-1.3 1.3-2.7 3 .3z" fill="#1FA55B" />
    <path d="M7.6 12.2l3 3 5.8-6.2" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export function RestaurantHero({ restaurant, isFav, onBack, onFav, onShare, backLabel, favLabel, shareLabel }) {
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
          {onShare && <button type="button" className="rp-hbtn" onClick={onShare} aria-label={shareLabel}><IcoShare /></button>}
        </div>
      </div>
      <div className={`rp-statusfill${solid ? ' is-on' : ''}`} ref={fillRef} aria-hidden="true" />
      {gallery && <RestaurantCoverGallery images={gallery.images} startIndex={gallery.index} name={restaurant.name} onClose={() => setGallery(null)} />}
    </>
  );
}

/** Do'kon: muqova (banner) YO'Q — oq fonda faqat orqaga / sevimli / ulashish tugmalari */
export function StoreTopBar({ isFav, onBack, onFav, onShare, backLabel, favLabel, shareLabel }) {
  return (
    <div className="rp-topbar" data-testid="store-topbar">
      <button type="button" className="rp-hbtn" onClick={onBack} aria-label={backLabel}><IcoBack /></button>
      <div className="rp-topbar__right">
        <button type="button" className={`rp-hbtn${isFav ? ' is-fav' : ''}`} onClick={onFav} aria-pressed={isFav} aria-label={favLabel}><IcoHeart filled={isFav} /></button>
        {onShare && <button type="button" className="rp-hbtn" onClick={onShare} aria-label={shareLabel}><IcoShare /></button>}
      </div>
    </div>
  );
}

export function RestaurantIdentity({ restaurant, isOpen, offToday, hoursLabel, onHours, t }) {
  const logo = restaurant.logoUrl || restaurant.logo;
  const status = isOpen ? t('restOpenShort') : (offToday ? t('restOffToday') : t('restClosedNow'));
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
        {restaurant.cuisine && <div className="rp-cuisine"><IcoPin /><span>{restaurant.cuisine}</span></div>}
        <div className="rp-pills">
          <span className={`rp-status ${isOpen ? 'is-open' : 'is-closed'}`} data-testid="rp-status"><i />{status}</span>
          {hoursLabel && (
            <button type="button" className="rp-hours" onClick={onHours} data-testid="rp-hours">
              <IcoClock /><span>{hoursLabel}</span>
            </button>
          )}
          {closing && (
            <span className="rp-closing" role="timer" aria-label={`${t('closingIn')} ${closing.label}`} data-testid="rp-closing">
              <span className="rp-closing__top"><IcoClock size={14} /><span>{t('closingIn')}</span></span>
              <b>{closing.label}</b>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * TENG ustunlar (yetkazish · bepul · reyting · yo'nalish · shartlar). Soni `items.length` ga teng (CSS --rp-cols).
 * items: [{ key, tone, icon, value, label, onClick?, disabled? }] — ma'lumot yo'q ustun xiralashadi; «Bepul yetkazish» bo'sh bo'lsa sahifa uni umuman bermaydi.
 */
export function RestaurantStats({ items }) {
  const ico = { bike: <IcoScooter />, gift: <IcoTruckFree />, star: <IcoStarGold />, nav: <IcoPinGreen />, info: <IcoInfoDoc /> };
  return (
    <div className="rp-stats" data-testid="rp-stats" role="group" style={{ '--rp-cols': items.length }}>
      {items.map((it) => {
        const interactive = Boolean(it.onClick) && !it.disabled;
        const Tag = interactive ? 'button' : 'div';
        return (
          <Tag key={it.key} type={interactive ? 'button' : undefined} className={`rp-stat rp-stat--${it.tone}${it.disabled ? ' is-off' : ''}`} onClick={interactive ? it.onClick : undefined}
            aria-label={`${it.value}, ${it.label}`}>
            <span className="rp-stat__ico">{ico[it.icon]}</span>
            <span className="rp-stat__val">{it.value}</span>
            <span className={`rp-stat__lbl${it.accentLabel ? ' is-accent' : ''}${it.strongLabel ? ' is-strong' : ''}`}>{it.label}</span>
          </Tag>
        );
      })}
    </div>
  );
}

/** Minimal buyurtma summasi (statistika ostida). `near` — yaqin manzil minimalkasi (admin qoidasi), ixtiyoriy. */
export function MinOrderBar({ label, value, none, nearLabel, nearValue }) {
  return (
    <div className="rp-minorder" data-testid="rp-minorder">
      <IcoBasket />
      <span className="rp-minorder__lbl">{label}</span>
      <b className={`rp-minorder__val${none ? ' is-none' : ''}`}>{value}</b>
      {nearLabel && <span className="rp-minorder__near">{nearLabel}: <b>{nearValue}</b></span>}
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
