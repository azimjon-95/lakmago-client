import { useEffect, useRef, useState } from 'react';
import { latinToCyrillic } from '@/lib/translitUz';
import { LEGAL } from '@/config/legal';
import { LANDING } from '@/config/landing';
import { TEXT } from './landingText';
import { ContactDialog } from './ContactDialog';
import {
  LandingDefs, IcBolt, IcShield, IcPin, IcGift, IcDish, IcBasket, IcRings, IcArea, IcStore,
  IcArrow, IcChevron, IcChevronR, IcDownload, IcMenu, IcClose, IcGlobe, IcApple, IcPlay, IcTelegram,
  IllCourier, IcPhone,
} from './icons';
import './Landing.css';

/*
 * Brauzerdagi oddiy mehmon uchun landing (lib/surface.js). Ilova (Telegram, iOS, Android) bu sahifani ko'rmaydi.
 *
 * Faqat haqiqiy ma'lumot: do'kon/hamkorlik havolalari va raqamlar config/landing.js dan —
 * bo'sh bo'lsa ko'rsatilmaydi yoki «Tez orada» turadi (taxminiy statistika YO'Q).
 * Tillar: UZ (lotin), ЎЗ (kirill — uz'dan avtomatik), RU.
 * Fon: position:fixed to'lqinli qatlam — skrollda ham to'liq rangli qoladi (iOS'da background-attachment:fixed ishlamaydi).
 */
const LANG_KEY = 'lgo_landing_lang';
const LANGS = ['uz', 'uzc', 'ru'];
const HTML_LANG = { uz: 'uz', uzc: 'uz-Cyrl', ru: 'ru' };
const PAYMENTS = 'Click, Payme, Paynet'; // brend nomlari — tarjima qilinmaydi
/* Restoran panelidagi haqiqiy buyurtmaning uch bosqichi (rasmlar: public/landing/panel-*.webp, namunaviy ma'lumot) */
const PANEL_STEPS = [['pending', 'p1t', 'p1d'], ['accepted', 'p2t', 'p2d'], ['ready', 'p3t', 'p3d']];
const PANEL_TOOLS = ['pf1', 'pf2', 'pf3', 'pf4'];
const NAV = [['top', 'navHome'], ['imkoniyatlar', 'navFeatures'], ['restoranlar', 'navRestaurants'], ['biz-haqimizda', 'navAbout']];

function initialLang() {
  try {
    const s = window.localStorage.getItem(LANG_KEY);
    if (LANGS.includes(s)) return s;
  } catch { /* storage yo'q */ }
  return String(navigator.language || '').toLowerCase().startsWith('ru') ? 'ru' : 'uz';
}

/** Matn: kirill — uz'dan avtomatik; boshqa tilda kalit bo'lmasa uz'ga qaytadi */
function makeT(lang) {
  return (key) => {
    if (lang === 'ru') return TEXT.ru[key] ?? TEXT.uz[key] ?? key;
    const uz = TEXT.uz[key] ?? key;
    return lang === 'uzc' ? latinToCyrillic(uz) : uz;
  };
}

/** Ko'p tilli config maydoni ({uz, ru}) */
const pick = (obj, lang) => (obj && typeof obj === 'object' ? (obj[lang === 'uzc' ? 'uz' : lang] ?? obj.uz ?? '') : String(obj ?? ''));

/** Skrollda yumshoq paydo bo'lish: [data-reveal] → .is-in (bir marta). Harakat kamaytirilgan bo'lsa — hech narsa yashirilmaydi */
function useReveal(rootRef) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    root.classList.add('has-reveal');
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    root.querySelectorAll('[data-reveal]').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [rootRef]);
}

function Store({ href, icon, title, sub, soon, soonLabel, wide, chevron }) {
  const inner = (
    <>
      <span className="lnd-store__icon">{icon}</span>
      <span className="lnd-store__text">
        <strong>{title}</strong>
        <small>{soon ? soonLabel : sub}</small>
      </span>
      {chevron && !soon && <IcChevronR className="lnd-store__chev" />}
    </>
  );
  const cls = `lnd-store${wide ? ' lnd-store--wide' : ''}`;
  if (soon || !href) {
    return <span className={`${cls} is-soon`} role="link" aria-disabled="true">{inner}</span>;
  }
  return <a className={cls} href={href} target="_blank" rel="noopener noreferrer">{inner}</a>;
}

function RestaurantPanel({ t, onContact }) {
  const [step, setStep] = useState(PANEL_STEPS[0][0]);
  return (
    <div className="lnd-panelx" data-reveal>
      <div className="lnd-panelx__head">
        <p className="lnd-panelx__tag"><IcStore />{t('pTag')}</p>
        <h2 className="lnd-panelx__title">{t('pA')} {t('pB')}</h2>
        <p className="lnd-panelx__desc">{t('pD')}</p>
      </div>

      <ol className="lnd-panelx__steps">
        {PANEL_STEPS.map(([id, title, desc], i) => (
          <li key={id}>
            <button type="button" aria-pressed={step === id} onClick={() => setStep(id)}>
              <b>{i + 1}</b>
              <strong>{t(title)}</strong>
              <small>{t(desc)}</small>
            </button>
          </li>
        ))}
      </ol>

      <figure className="lnd-panelx__screen">
        <div className="lnd-panelx__frame">
          {PANEL_STEPS.map(([id, title]) => (
            <picture key={id} className={step === id ? 'is-on' : undefined} aria-hidden={step !== id}>
              <source media="(min-width: 768px)" srcSet={`/landing/panel-desk-${id}.webp`} width="1600" height="1075" />
              <img src={`/landing/panel-card-${id}.webp`} width="780" height="1035" alt={`${t('panelT')}: ${t(title)}`} loading="lazy" decoding="async" />
            </picture>
          ))}
        </div>
        <figcaption>{t('pNote')}</figcaption>
      </figure>

      <div className="lnd-panelx__foot">
        <ul>
          {PANEL_TOOLS.map((k) => <li key={k}>{t(k)}</li>)}
        </ul>
        {LANDING.partnerUrl ? (
          <a className="lnd-btn" href={LANDING.partnerUrl} target="_blank" rel="noopener noreferrer">
            {t('pBtn')} <IcArrow />
          </a>
        ) : (
          <button type="button" className="lnd-btn" onClick={onContact}>{t('pBtn')} <IcArrow /></button>
        )}
      </div>
    </div>
  );
}

export default function LandingPage() {
  const rootRef = useRef(null);
  const [lang, setLang] = useState(initialLang);
  const [menu, setMenu] = useState(false);
  const [contact, setContact] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const t = makeT(lang);
  useReveal(rootRef);

  // Shrift faqat landing uchun (kirill ham bor) — ilova bundle'iga tegmaydi
  useEffect(() => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Manrope:wght@500;600;700;800&display=swap';
    document.head.appendChild(link);
    return () => link.remove();
  }, []);

  useEffect(() => {
    const prev = document.documentElement.lang;
    document.documentElement.lang = HTML_LANG[lang];
    try { window.localStorage.setItem(LANG_KEY, lang); } catch { /* storage yo'q */ }
    return () => { document.documentElement.lang = prev; };
  }, [lang]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!menu) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setMenu(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menu]);

  const year = new Date().getFullYear();
  const features = [
    { icon: <IcBolt />, title: t('s1t'), sub: t('s1d') },
    { icon: <IcShield />, title: t('s2t'), sub: `${PAYMENTS} ${t('s2d')}` },
    { icon: <IcPin />, title: t('s3t'), sub: t('s3d') },
    { icon: <IcGift />, title: t('s4t'), sub: t('s4d') },
  ];
  const steps = [
    { key: 'order', title: t('st1t'), sub: t('st1d'), img: 'phone', w: [440, 760], alt: '' },
    { key: 'cook', title: t('st2t'), sub: t('st2d'), img: 'chef', w: [560, 960], alt: '' },
    { key: 'ship', title: t('st3t'), sub: t('st3d'), img: 'courier', w: [560, 960], alt: '' },
  ];
  // «Biz haqimizda» qatori: config'da haqiqiy raqam bo'lsa — o'sha (3 tagacha), bo'lmasa — xizmatlar
  const aboutIcons = [<IcDish key="d" />, <IcBasket key="b" />, <IcRings key="r" />];
  const about = LANDING.stats.length
    ? LANDING.stats.slice(0, 3).map((s, i) => ({ icon: aboutIcons[i], title: s.value, sub: pick(s.label, lang) }))
    : [
        { icon: aboutIcons[0], title: t('ab1t'), sub: t('ab1d') },
        { icon: aboutIcons[1], title: t('ab2t'), sub: t('ab2d') },
        { icon: aboutIcons[2], title: t('ab3t'), sub: t('ab3d') },
      ];
  about.push({ icon: <IcArea />, title: t('covT'), sub: t('covD') });

  return (
    <div className={`lnd${scrolled ? ' is-scrolled' : ''}`} id="top" ref={rootRef}>
      <LandingDefs />

      {/* To'lqinli fon — ekranga qadalgan, skrollda ham to'liq rangli */}
      <div className="lnd-bg" aria-hidden="true">
        <div className="lnd-bg__blob lnd-bg__blob--a" />
        <div className="lnd-bg__blob lnd-bg__blob--b" />
        <svg className="lnd-bg__wave lnd-bg__wave--top" viewBox="0 0 2880 320" preserveAspectRatio="none">
          <path d="M0 180C240 80 480 280 720 180S1200 80 1440 180s480 100 720 0 480-100 720 0V0H0z" />
        </svg>
        <svg className="lnd-bg__wave lnd-bg__wave--bottom" viewBox="0 0 2880 320" preserveAspectRatio="none">
          <path d="M0 140c240 100 480-100 720 0s480 100 720 0 480-100 720 0 480 100 720 0v180H0z" />
        </svg>
        <svg className="lnd-bg__ribbons" viewBox="0 0 1440 900" preserveAspectRatio="none">
          <path d="M-40 640C260 520 420 760 720 620s520-300 760-180" />
          <path d="M-40 700C300 600 460 820 760 680s500-260 720-160" />
        </svg>
      </div>

      <a className="lnd-skip" href="#asosiy">Skip to content</a>

      <header className="lnd-head">
        <div className="lnd-wrap lnd-head__row">
          <a className="lnd-brand" href="#top" aria-label="Lokma Go">
            <img src="/brand/lokma-go-icon.png" alt="" width="40" height="40" />
            <span>Lokma Go</span>
          </a>

          <nav className="lnd-nav" aria-label={t('menu')}>
            {NAV.map(([id, k]) => <a key={id} href={`#${id}`}>{t(k)}</a>)}
          </nav>

          <div className="lnd-head__tools">
            <button type="button" className="lnd-call" aria-haspopup="dialog" aria-label={t('hkTitle')} onClick={() => { setMenu(false); setContact(true); }}>
              <IcPhone />
            </button>
            <label className="lnd-lang">
              <span className="lnd-sr">{t('langLabel')}</span>
              <IcGlobe className="lnd-lang__globe" />
              <select value={lang} onChange={(e) => setLang(e.target.value)}>
                <option value="uz">UZ</option>
                <option value="uzc">ЎЗ</option>
                <option value="ru">RU</option>
              </select>
              <IcChevron className="lnd-lang__chev" />
            </label>
            <a className="lnd-cta-btn" href="#yuklab-olish">
              {t('navCta')} <IcDownload />
            </a>
            <button
              type="button"
              className="lnd-burger"
              aria-expanded={menu}
              aria-controls="lnd-menu"
              aria-label={t('menu')}
              onClick={() => setMenu((v) => !v)}
            >
              {menu ? <IcClose /> : <IcMenu />}
            </button>
          </div>
        </div>

        <nav id="lnd-menu" className={`lnd-menu${menu ? ' is-open' : ''}`} aria-label={t('menu')} hidden={!menu}>
          {NAV.map(([id, k]) => (
            <a key={id} href={`#${id}`} onClick={() => setMenu(false)}>{t(k)} <IcChevronR /></a>
          ))}
          <a className="lnd-menu__cta" href="#yuklab-olish" onClick={() => setMenu(false)}>
            {t('navCta')} <IcDownload />
          </a>
        </nav>
      </header>

      <main id="asosiy">
        {/* ═══ HERO ═══ */}
        <section className="lnd-hero">
          <div className="lnd-wrap lnd-hero__grid">
            <div className="lnd-hero__copy">
              <p className="lnd-badge"><IcBolt /> {t('badge')}</p>
              <h1 className="lnd-h1">
                {t('h1a')} <span className="lnd-swoosh">{t('h1b')}</span>
              </h1>
              <p className="lnd-lead">{t('lead')}</p>

              <div className="lnd-dl" id="yuklab-olish">
                <Store
                  icon={<IcApple />} title="App Store" sub={t('dlDownload')}
                  href={LANDING.appStoreUrl} soon={!LANDING.appStoreUrl} soonLabel={t('dlSoon')}
                />
                <Store
                  icon={<IcPlay />} title="Google Play" sub={t('dlDownload')}
                  href={LANDING.googlePlayUrl} soon={!LANDING.googlePlayUrl} soonLabel={t('dlSoon')}
                />
                <Store
                  wide chevron icon={<IcTelegram />} title={`Telegram — ${t('tgT')}`} sub={t('tgD')}
                  href={LANDING.telegramUrl}
                />
              </div>
            </div>

            <div className="lnd-hero__visual">
              <img
                className="lnd-phone"
                src="/landing/hero-app-800.webp"
                srcSet="/landing/hero-app-800.webp 800w, /landing/hero-app-1293.webp 1293w"
                sizes="(min-width: 1024px) 50vw, 94vw"
                width="1293"
                height="1146"
                alt="Lokma Go ilovasi"
                fetchpriority="high"
                decoding="async"
              />
            </div>
          </div>
        </section>

        {/* ═══ IMKONIYATLAR ═══ */}
        <section className="lnd-wrap lnd-sec" id="imkoniyatlar">
          <ul className="lnd-panel lnd-feats" data-reveal>
            {features.map((f) => (
              <li key={f.title}>
                <span className="lnd-ico">{f.icon}</span>
                <span className="lnd-feats__text">
                  <strong>{f.title}</strong>
                  <small>{f.sub}</small>
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* ═══ QANDAY ISHLAYDI ═══ */}
        <section className="lnd-wrap lnd-sec lnd-how" id="qanday-ishlaydi">
          <div className="lnd-how__head" data-reveal>
            <p className="lnd-pill"><IcBolt />{t('howT')}</p>
            <h2 className="lnd-how__title">
              {t('howA')} <span className="lnd-swoosh">{t('howB')}</span>
            </h2>
          </div>
          <ol className="lnd-flow">
            {steps.map((s, i) => (
              <li key={s.key} className={`lnd-fc lnd-fc--${s.key}`} data-reveal style={{ '--d': `${i * 130}ms` }}>
                <span className="lnd-fc__media">
                  <img
                    src={`/landing/how-${s.img}-${s.w[1]}.webp`}
                    srcSet={`/landing/how-${s.img}-${s.w[0]}.webp ${s.w[0]}w, /landing/how-${s.img}-${s.w[1]}.webp ${s.w[1]}w`}
                    sizes="(min-width: 1024px) 34vw, (min-width: 640px) 60vw, 94vw"
                    alt={s.alt}
                    loading="lazy"
                    decoding="async"
                  />
                </span>
                <span className="lnd-fc__text">
                  <b className="lnd-fc__num">{i + 1}</b>
                  <strong>{s.title}</strong>
                  <small>{s.sub}</small>
                </span>
                {i < steps.length - 1 && <span className="lnd-fc__next" aria-hidden="true"><IcArrow /></span>}
              </li>
            ))}
          </ol>
        </section>

        {/* ═══ RESTORANLAR UCHUN ═══ */}
        <section className="lnd-wrap lnd-sec" id="restoranlar">
          <RestaurantPanel t={t} onContact={() => setContact(true)} />
        </section>

        {/* ═══ BIZ HAQIMIZDA ═══ */}
        <section className="lnd-wrap lnd-sec" id="biz-haqimizda">
          <ul className="lnd-panel lnd-about" data-reveal>
            {about.map((a) => (
              <li key={a.title}>
                <span className="lnd-ico">{a.icon}</span>
                <span>
                  <strong>{a.title}</strong>
                  <small>{a.sub}</small>
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* ═══ YAKUNIY BANNER ═══ */}
        <section className="lnd-wrap lnd-sec">
          <a className="lnd-band" href="#yuklab-olish" data-reveal aria-label={t('navCta')}>
            <span className="lnd-band__city" aria-hidden="true" />
            <IllCourier className="lnd-band__courier" />
            <span className="lnd-band__text">
              {t('ctaA')}<br />{t('ctaB')}
            </span>
            <span className="lnd-band__go"><IcArrow /></span>
          </a>
        </section>
      </main>

      <footer className="lnd-foot">
        <div className="lnd-wrap lnd-foot__row">
          <span>© {year} {LEGAL.company} {LEGAL.form}. {t('rights')}</span>
          <a href="/privacy">{t('privacy')}</a>
        </div>
      </footer>

      <ContactDialog open={contact} onClose={() => setContact(false)} t={t} />
    </div>
  );
}
