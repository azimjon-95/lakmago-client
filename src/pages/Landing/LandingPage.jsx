import { useEffect, useState } from 'react';
import { botOpenLink } from '@/lib/telegram';
import { latinToCyrillic } from '@/lib/translitUz';
import { LEGAL } from '@/config/legal';
import { LANDING } from '@/config/landing';
import { TEXT } from './landingText';
import {
  IconApple, IconPlay, IconTelegram, IconGlobe, IconArrow, IconChevron, IconMenu, IconClose,
  IconBolt, IconShield, IconPin, IconGift, IconFood, IconBasket, IconTable, IconTrack,
  IconPhone, IconCard, IconScooter,
} from './icons';
import './Landing.css';

/*
 * Brauzerdagi oddiy mehmon uchun landing (lib/surface.js). Ilova (Telegram, iOS, Android) bu sahifani ko'rmaydi.
 *
 * Faqat haqiqiy ma'lumot: do'kon havolalari, hamkorlik havolasi, raqamlar va sharhlar config/landing.js dan —
 * bo'sh bo'lsa ko'rsatilmaydi / «Tez orada» turadi (taxminiy statistika va yozilgan sharh YO'Q).
 * Tillar: UZ (lotin), ЎЗ (kirill — uz'dan avtomatik), RU.
 */
const LANG_KEY = 'lgo_landing_lang';
const LANGS = ['uz', 'uzc', 'ru'];
const HTML_LANG = { uz: 'uz', uzc: 'uz-Cyrl', ru: 'ru' };
const PAYMENTS = 'Click, Payme, Paynet'; // brend nomlari — tarjima qilinmaydi

function initialLang() {
  try {
    const s = window.localStorage.getItem(LANG_KEY);
    if (LANGS.includes(s)) return s;
  } catch { /* storage yo'q */ }
  return String(navigator.language || '').toLowerCase().startsWith('ru') ? 'ru' : 'uz';
}

/** Matn tanlash: kirill — uz'dan avtomatik; boshqa tilda kalit bo'lmasa uz'ga qaytadi */
function makeT(lang) {
  return (key) => {
    if (lang === 'ru') return TEXT.ru[key] ?? TEXT.uz[key] ?? key;
    const uz = TEXT.uz[key] ?? key;
    return lang === 'uzc' ? latinToCyrillic(uz) : uz;
  };
}

/** Ko'p tilli maydon ({uz, ru}) — config'dagi statistika/sharhlar uchun */
const pick = (obj, lang) => (obj && typeof obj === 'object' ? (obj[lang === 'uzc' ? 'uz' : lang] ?? obj.uz ?? '') : String(obj ?? ''));

function Store({ href, icon, title, sub, soon, soonLabel, external = true, tone = 'light' }) {
  const inner = (
    <>
      <span className="lnd-store__icon">{icon}</span>
      <span className="lnd-store__text">
        <strong>{title}</strong>
        <small>{soon ? soonLabel : sub}</small>
      </span>
      {!soon && <IconArrow className="lnd-store__go" />}
    </>
  );
  if (soon) {
    return <span className={`lnd-store lnd-store--${tone} is-soon`} role="link" aria-disabled="true">{inner}</span>;
  }
  return (
    <a
      className={`lnd-store lnd-store--${tone}`}
      href={href}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {inner}
    </a>
  );
}

function Downloads({ t, variant }) {
  // hero: to'rttasi ham och; yakuniy blok: ikkitasi to'q, ikkitasi och (dizayn bo'yicha)
  const tones = variant === 'cta' ? ['dark', 'dark', 'light', 'light'] : ['light', 'light', 'light', 'light'];
  return (
    <div className={`lnd-dl lnd-dl--${variant}`}>
      <Store
        tone={tones[0]} icon={<IconApple />} title="App Store" sub={t('dlDownload')}
        href={LANDING.appStoreUrl} soon={!LANDING.appStoreUrl} soonLabel={t('dlSoon')}
      />
      <Store
        tone={tones[1]} icon={<IconPlay />} title="Google Play" sub={t('dlDownload')}
        href={LANDING.googlePlayUrl} soon={!LANDING.googlePlayUrl} soonLabel={t('dlSoon')}
      />
      <Store tone={tones[2]} icon={<IconGlobe />} title={t('dlWeb')} sub={t('dlWebSub')} href="/?app=1" external={false} />
      <Store tone={tones[3]} icon={<IconTelegram />} title="Telegram" sub={t('dlTg')} href={botOpenLink()} />
    </div>
  );
}

export default function LandingPage() {
  const [lang, setLang] = useState(initialLang);
  const [menu, setMenu] = useState(false);
  const t = makeT(lang);

  // Sarlavha shriftlari (700/800) faqat landing uchun — ilova bundle'iga tegmaydi
  useEffect(() => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@500;600;700;800&display=swap';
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
    if (!menu) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setMenu(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menu]);

  const year = new Date().getFullYear();
  const steps = [
    { icon: <IconPhone />, label: t('h1s') },
    { icon: <IconFood />, label: t('h2s') },
    { icon: <IconCard />, label: t('h3s') },
    { icon: <IconScooter />, label: t('h4s') },
  ];
  const features = [
    { icon: <IconBolt />, title: t('s1t'), sub: t('s1d') },
    { icon: <IconShield />, title: t('s2t'), sub: PAYMENTS },
    { icon: <IconPin />, title: t('s3t'), sub: t('s3d') },
    { icon: <IconGift />, title: t('s4t'), sub: t('s4d') },
  ];
  const cards = [
    { key: 'food', icon: <IconFood />, title: t('c1t'), sub: t('c1d') },
    { key: 'market', icon: <IconBasket />, title: t('c2t'), sub: t('c2d') },
    { key: 'dine', icon: <IconTable />, title: t('c3t'), sub: t('c3d') },
    { key: 'track', icon: <IconTrack />, title: t('c4t'), sub: t('c4d') },
  ];

  return (
    <div className="lnd" id="top">
      <a className="lnd-skip" href="#asosiy">Skip to content</a>

      <header className="lnd-head">
        <div className="lnd-wrap lnd-head__row">
          <a className="lnd-brand" href="#top" aria-label="Lokma Go">
            <img src="/brand/lokma-go-icon.png" alt="" width="40" height="40" />
            <span>Lokma Go</span>
          </a>

          <nav className="lnd-nav" aria-label="Asosiy">
            <a href="#xizmatlar">{t('navServices')}</a>
            <a href="#qanday-ishlaydi">{t('navHow')}</a>
            <a href="#hamkorlik">{t('navPartner')}</a>
            <a href="#yuklab-olish">{t('navDownload')}</a>
          </nav>

          <div className="lnd-head__tools">
            <label className="lnd-lang">
              <span className="lnd-sr">{t('langLabel')}</span>
              <IconGlobe className="lnd-lang__globe" />
              <select value={lang} onChange={(e) => setLang(e.target.value)}>
                <option value="uz">UZ</option>
                <option value="uzc">ЎЗ</option>
                <option value="ru">RU</option>
              </select>
              <IconChevron className="lnd-lang__chev" />
            </label>
            <button
              type="button"
              className="lnd-burger"
              aria-expanded={menu}
              aria-controls="lnd-menu"
              aria-label={t('menu')}
              onClick={() => setMenu((v) => !v)}
            >
              {menu ? <IconClose /> : <IconMenu />}
            </button>
          </div>
        </div>

        {menu && (
          <nav id="lnd-menu" className="lnd-menu" aria-label={t('menu')}>
            {[['xizmatlar', 'navServices'], ['qanday-ishlaydi', 'navHow'], ['hamkorlik', 'navPartner'], ['yuklab-olish', 'navDownload']].map(([id, k]) => (
              <a key={id} href={`#${id}`} onClick={() => setMenu(false)}>{t(k)}</a>
            ))}
          </nav>
        )}
      </header>

      <main id="asosiy">
        {/* ═══ HERO ═══ */}
        <section className="lnd-hero">
          <div className="lnd-wrap lnd-hero__grid">
            <div className="lnd-hero__copy">
              <p className="lnd-badge"><IconBolt /> {t('badge')}</p>
              <h1 className="lnd-h1">
                {t('h1a')} <span className="lnd-h1__accent">{t('h1b')}</span>
              </h1>
              <p className="lnd-lead">{t('lead')}</p>
              <Downloads t={t} variant="hero" />
            </div>

            <div className="lnd-hero__visual">
              <img
                className="lnd-phone"
                src="/landing/hero-phone-800.webp"
                srcSet="/landing/hero-phone-800.webp 800w, /landing/hero-phone-1334.webp 1334w"
                sizes="(min-width: 1024px) 46vw, 92vw"
                width="1334"
                height="1179"
                alt="Lokma Go ilovasi"
                fetchpriority="high"
                decoding="async"
              />
            </div>
          </div>
        </section>

        {/* ═══ AFZALLIKLAR ═══ */}
        <section className="lnd-wrap lnd-feats" aria-label="Afzalliklar">
          <ul>
            {features.map((f) => (
              <li key={f.title}>
                <span className="lnd-feats__icon">{f.icon}</span>
                <strong>{f.title}</strong>
                <small>{f.sub}</small>
              </li>
            ))}
          </ul>
        </section>

        {/* ═══ EKOTIZIM ═══ */}
        <section className="lnd-wrap lnd-eco" id="xizmatlar">
          <h2 className="lnd-h2">{t('ecoA')} <span className="lnd-h2__accent">{t('ecoB')}</span></h2>
          <p className="lnd-sub">{t('ecoSub')}</p>
          <ul className="lnd-eco__grid">
            {cards.map((c) => (
              <li key={c.key} className={`lnd-card lnd-card--${c.key}`}>
                <span className="lnd-card__icon">{c.icon}</span>
                <h3>{c.title}</h3>
                <p>{c.sub}</p>
                <span className="lnd-card__go" aria-hidden="true"><IconArrow /></span>
              </li>
            ))}
          </ul>
        </section>

        {/* ═══ HAMKORLIK ═══ */}
        <section className="lnd-wrap lnd-partner" id="hamkorlik">
          <div className="lnd-partner__box">
            <div className="lnd-partner__copy">
              <h2 className="lnd-partner__title">
                {t('pA')} <span className="lnd-partner__accent">{t('pB')}</span>
              </h2>
              <p>{t('pD')}</p>
              {LANDING.partnerUrl && (
                <a className="lnd-btn" href={LANDING.partnerUrl} target="_blank" rel="noopener noreferrer">
                  {t('pBtn')} <IconArrow />
                </a>
              )}
            </div>

            {/* Dekorativ panel (raqamsiz — haqiqiy ma'lumot emas, faqat tasvir) */}
            <div className="lnd-laptop" aria-hidden="true">
              <div className="lnd-laptop__screen">
                <div className="lnd-laptop__side">
                  <i /><i /><i /><i />
                </div>
                <div className="lnd-laptop__main">
                  <b>{t('pPanel')}</b>
                  <div className="lnd-laptop__bars">
                    {[38, 52, 44, 66, 58, 80, 92].map((h, i) => <span key={i} style={{ height: `${h}%` }} />)}
                  </div>
                </div>
              </div>
              <div className="lnd-laptop__base" />
            </div>
          </div>
        </section>

        {/* ═══ QANDAY ISHLAYDI ═══ */}
        <section className="lnd-wrap lnd-how" id="qanday-ishlaydi">
          <h2 className="lnd-h2 lnd-h2--left">{t('howT')}</h2>
          <ol className="lnd-steps">
            {steps.map((s, i) => (
              <li key={s.label}>
                <span className="lnd-steps__icon">{s.icon}</span>
                <span className="lnd-steps__label">{s.label}</span>
                {i < steps.length - 1 && <IconArrow className="lnd-steps__arrow" />}
              </li>
            ))}
          </ol>
        </section>

        {/* ═══ RAQAMLAR — faqat config'da haqiqiy qiymat bo'lsa ═══ */}
        {LANDING.stats.length > 0 && (
          <section className="lnd-wrap lnd-stats" aria-label={t('statsT')}>
            <ul>
              {LANDING.stats.map((s) => (
                <li key={s.value + pick(s.label, lang)}>
                  <strong>{s.value}</strong>
                  <small>{pick(s.label, lang)}</small>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ═══ SHARHLAR — faqat config'da haqiqiy sharh bo'lsa ═══ */}
        {LANDING.reviews.length > 0 && (
          <section className="lnd-wrap lnd-reviews" aria-label={t('revT')}>
            <h2 className="lnd-h2 lnd-h2--left">{t('revT')}</h2>
            <ul>
              {LANDING.reviews.map((r) => (
                <li key={r.name}>
                  <blockquote>{pick(r.text, lang)}</blockquote>
                  <cite>{r.name}</cite>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ═══ YAKUNIY CTA ═══ */}
        <section className="lnd-wrap lnd-cta" id="yuklab-olish">
          <div className="lnd-cta__box">
            <div className="lnd-cta__copy">
              <h2>{t('ctaT')}</h2>
              <p>{t('ctaD')}</p>
              <Downloads t={t} variant="cta" />
            </div>
          </div>
        </section>
      </main>

      <footer className="lnd-foot">
        <div className="lnd-wrap lnd-foot__row">
          <span>© {year} {LEGAL.company} {LEGAL.form}. {t('rights')}</span>
          <a href="/privacy">{t('privacy')}</a>
        </div>
      </footer>
    </div>
  );
}
