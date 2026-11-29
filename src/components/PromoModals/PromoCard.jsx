import { useLayoutEffect, useRef } from 'react';
// Sarlavha şrifti — Inter Tight (plakatdagi qalin, ensiz şriftga eñ yaqini), ilovaniñ ŏzida:
// Google Fonts'siz, Telegram içida tez. @font-face faqat e'lon qiladi — fayl oyna çiqqandagina yuklanadi.
import '@fontsource/inter-tight/800.css';
import '@fontsource/inter-tight/900.css';
import './PromoCard.css';

/*
 * ═══ REKLAMA OYNASI KARTASI (mijoz ilovasi va admin oldindan kŏrişi — BIR XIL kod) ═══
 * Şablonlar:
 *   brush    — asosiy reklama plakati bilan AYNAN bir xil: ramka (chŏtka zarbalari va nuqtalar) plakatniñ
 *              ŏzidan ajratilgan (/promo/brush-frame.webp), sarlavha, rasm va lenta plakat ŏlçovlarida
 *   image    — faqat rasm: matnsiz, ramkasiz, rasm oynani chetdan-chetgacha qoplaydi; pastda 0–2 ta tugma (nom + havola)
 *   coupon   — tŏq sariq kupon: teşikli çet, uzib olinadigan pastki qism
 *   sunburst — tŏq sariq nurlar, oq sarlavha, urğu qora stikerda
 * Matn: *yulduzça* içidagi qism urğu rangida. Matn har doim kartaga SIĞADI:
 * şrift ŏlçami karta eniga qarab hisoblanadi va siğmagunça kiçraytiriladi (dizayn buzilmaydi).
 */
/** Eski çaqiruvlar uçun (shrift endi paket orqali keladi) — heç narsa qilmaydi */
export function ensurePromoFont() {}

/** "*sŏz*" → urğu bŏlaklari. Natija — React elementlari (HTML emas) */
export function renderMarked(text = '') {
  return String(text).split(/(\*[^*]+\*)/g).filter(Boolean).map((part, i) => (
    part.startsWith('*') && part.endsWith('*') && part.length > 2
      ? <span key={i} className="pm-acc">{part.slice(1, -1)}</span>
      : <span key={i}>{part}</span>
  ));
}

/** Cloudinary rasmi: avtomatik format (shaffoflik saqlanadi) va ŏlçam */
export function promoImg(url = '') {
  if (!/res\.cloudinary\.com\/.+\/upload\//.test(url) || /\/upload\/[a-z]_/.test(url)) return url;
  return url.replace('/upload/', '/upload/f_auto,q_auto,w_800/');
}

/**
 * Matnni ŏz qutisiga siğdiradi: boşlanğiç ŏlçam = karta eni × ratio, siğmagunça 1px kichraytiriladi.
 * Şrift yuklañaç va karta ŏlçami ŏzgarganda qayta hisoblanadi.
 */
function Fit({ as: Tag = 'div', className, ratio, min, maxLines = 0, children, deps }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const card = el.closest('.pm-card');
    const fit = () => {
      const box = el.parentElement;
      const w = card?.clientWidth || 320;
      let size = Math.round(w * ratio);
      el.style.fontSize = `${size}px`;
      // Qatorlar soni: balandlik / (shrift × qator oraliği). maxLines — kŏp qatorga bŏlinib ketmasin
      const lines = () => {
        const lh = parseFloat(getComputedStyle(el).lineHeight) || size * 1.1;
        return Math.round(el.scrollHeight / lh);
      };
      let guard = 80;
      while (guard-- > 0 && size > min && (el.scrollHeight > box.clientHeight + 1 || el.scrollWidth > box.clientWidth + 1 || (maxLines && lines() > maxLines))) {
        size -= 1;
        el.style.fontSize = `${size}px`;
      }
    };
    fit();
    let alive = true;
    document.fonts?.ready?.then(() => { if (alive) fit(); });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
    if (ro && card) ro.observe(card);
    return () => { alive = false; ro?.disconnect(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return <Tag ref={ref} className={className}>{children}</Tag>;
}

export const PROMO_TEMPLATES = ['brush', 'coupon', 'sunburst', 'image'];

export function PromoCard({ promo, onClose, onAction, onButton, preview = false }) {
  // Kupon kesimlari karta eniga nisbatan (kichik kŏrinişda ham tŏğri)
  const cardRef = useRef(null);
  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!el) return undefined;
    const set = () => el.style.setProperty('--pm-notch', `${Math.max(4, Math.round(el.clientWidth * 0.044))}px`);
    set();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(set) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, []);
  const t = PROMO_TEMPLATES.includes(promo?.template) ? promo.template : 'brush';
  const title = promo?.title || '';
  const footer = promo?.footer || '';
  const img = promoImg(promo?.imageUrl || '');
  const clickable = Boolean(promo?.link) && !preview;
  const Footer = clickable ? 'button' : 'div';
  // Tugmalar faqat "Faqat rasm" şablonida (server ham şunday saqlaydi)
  const buttons = t === 'image' ? (promo?.buttons || []).filter((b) => b?.label).slice(0, 2) : [];

  const closeBtn = onClose && (
    <button type="button" className="pm-close" onClick={onClose} aria-label="Yopiş">
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg>
    </button>
  );

  /* Faqat rasm: butun kartani qoplaydi, ramka va matn yŏq; havola bŏlsa — butun rasm bosiladi */
  if (t === 'image') {
    const Cover = clickable ? 'button' : 'div';
    return (
      <div ref={cardRef} className={`pm-card pm-t-image${buttons.length ? ' pm-has-btns' : ''}${preview ? ' pm-preview' : ''}`} role="document">
        <Cover type={clickable ? 'button' : undefined} className="pm-coverbtn" onClick={clickable ? onAction : undefined} aria-label={clickable ? 'Kŏriş' : undefined}>
          {img ? <img className="pm-cover" src={img} alt="" draggable="false" /> : <span className="pm-cover pm-cover--empty" aria-hidden="true">Rasm yuklañ</span>}
        </Cover>
        {/* Pastdagi tugmalar (0–2 ta): nom + havola. Birinçisi asosiy (tŏq sariq), ikkinçisi şişasimon */}
        {buttons.length > 0 && (
          <div className="pm-btns" data-n={buttons.length}>
            {buttons.map((b, i) => (
              <button key={`${i}-${b.label}`} type="button" className={`pm-btn ${i === 0 ? 'pm-btn--primary' : 'pm-btn--ghost'}`}
                tabIndex={preview ? -1 : 0} onClick={preview ? undefined : () => onButton?.(i, b)}>
                <span className="pm-btn-text">{b.label}</span>
              </button>
            ))}
          </div>
        )}
        {closeBtn}
      </div>
    );
  }

  return (
    <div ref={cardRef} className={`pm-card pm-t-${t}${preview ? ' pm-preview' : ''}`} role="document">
      {t === 'brush' && <div className="pm-frame" aria-hidden="true" />}
      {t === 'sunburst' && <div className="pm-rays" aria-hidden="true" />}
      {t === 'coupon' && <div className="pm-perf" aria-hidden="true" />}
      {t === 'sunburst' && <div className="pm-dots pm-dots--l" aria-hidden="true" />}
      {t === 'sunburst' && <div className="pm-dots pm-dots--r" aria-hidden="true" />}
      {closeBtn}

      <div className="pm-titlebox">
        <Fit as="h2" className="pm-title" ratio={t === 'brush' ? 0.1 : 0.096} min={preview ? 4 : 13} maxLines={4} deps={[title, t]}>{renderMarked(title)}</Fit>
      </div>

      <div className="pm-imgbox">
        {img ? <img className="pm-img" src={img} alt="" draggable="false" /> : <div className="pm-img pm-img--empty" aria-hidden="true">🍽</div>}
      </div>

      {footer && (
        <Footer type={clickable ? 'button' : undefined} className="pm-foot" onClick={clickable ? onAction : undefined}>
          <span className="pm-footbox">
            <Fit as="span" className="pm-foottext" ratio={t === 'brush' ? 0.054 : 0.06} min={preview ? 3 : 11} maxLines={Math.max(2, footer.split('\n').length)} deps={[footer, t]}>{renderMarked(footer)}</Fit>
          </span>
          {t === 'brush' && <Swoosh />}
          {clickable && (
            <svg className="pm-foot-go" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M9 6l6 6-6 6" stroke="currentColor" strokeWidth="2.8" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
          )}
        </Footer>
      )}
      {!footer && clickable && <button type="button" className="pm-foot pm-foot--bare" onClick={onAction}><span className="pm-footbox"><span className="pm-foottext">{promo?.actionLabel || 'Kŏriş'}</span></span></button>}
    </div>
  );
}

/* Lenta içidagi tŏq sariq çŏtka çiziği (plakatdagi kabi ikkinçi qator ostida) */
function Swoosh() {
  return (
    <svg className="pm-swoosh" viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <filter id="pm-rough" x="-5%" y="-60%" width="110%" height="220%">
          <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="4" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
      <path d="M2 9 C 50 4, 120 2, 198 5" stroke="#F2661A" strokeWidth="3.4" strokeLinecap="round" fill="none" filter="url(#pm-rough)" />
    </svg>
  );
}
