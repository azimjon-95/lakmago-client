import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import { useT } from '@/i18n';
import { api } from '@/api';
import { haptic } from '@/lib/telegram';
import { formatSom } from '@/lib/utils';
import { useModalBackClose } from '@/hooks/useModalBackClose';
import { PayLogo, PAY_LOGOS, CheckBadge, PayMethodCard, CashArt, CardStackArt } from './CheckoutParts';
import { PAY_METHODS, buildPayOptions, firstReady, nothingPayable, displayAmount, paynetOpenUrl } from './paymentPicker';

/*
 * ═══ YAGONA TO'LOV OYNASI (Click · Payme · Paynet) ═══
 *
 * BITTA oyna, bitta tugma (naqd yoki karta → Click / Payme / Paynet):
 *   • Naqd — «Naqd orqali to'lash»: buyurtma yaratiladi va yakunlanadi.
 *   • Karta — «Click orqali to'lash»: buyurtma tanlangan tizim bilan yaratiladi, havola olinadi va O'ZI ochiladi.
 *     Telefon avtomatik ochishni bloklasa (iOS), shu oynadagi shu tugma havolani qayta ochadi.
 * Mijoz usulni istalgan payt almashtira oladi: boshqa usul tanlab bossa, `choose.onSwitch` eski to'lanmagan
 * buyurtmani bekor qilib yangisini yaratadi (Click ↔ Paynet bitta buyurtmada, bekor qilinmaydi).
 * «Davom ettirish» (eski to'lanmagan buyurtma) — xuddi shu oyna, `choose` siz.
 *
 * O'zgarmagan qoidalar:
 *   • Savat to'lov tasdiqlanmaguncha TOZALANMAYDI (CLAUDE.md 3-qoida) — bu oyna savatga tegmaydi.
 *   • "Buyurtma qabul qilindi" DEYILMAYDI — pastda "to'lov tasdiqlangach restoranga yuboriladi".
 *   • Click havolasi mijoz BOSISHI ICHIDA ochiladi (openUrl) — shuning uchun havolalar oldindan olinadi.
 *   • To'lov holatini CartPage avvalgidek o'zi kuzatadi (pendingPayment + polling).
 */
export function PaymentPickerSheet({ orderId = null, amount, available, openUrl, onChoose, onClose, choose = null, orderMethod = 'click' }) {
  const t = useT();
  useModalBackClose(true, onClose);

  const availKey = (available || []).join(',');
  const [links, setLinks] = useState({});
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState(null);
  const [step, setStep] = useState('pick'); // 'pick' | 'paynet'
  const [copied, setCopied] = useState(false);
  // Shu oynadan yuborilgan tizim — buyurtma aynan shu usul bilan yaratilgan
  const [submitted, setSubmitted] = useState(null);
  const autoOpened = useRef(false);
  // Server: Payme havolasi faqat 'payme' buyurtmaga; Click va Paynet — 'click' buyurtmaga
  const madeFor = submitted ? (submitted === 'payme' ? 'payme' : 'click') : orderMethod;
  const fits = (name) => (name === 'payme') === (madeFor === 'payme');

  // Havolalarni oldindan olish (serverda hech narsa yozilmaydi — faqat havola/ko'rsatma)
  useEffect(() => {
    if (!orderId) { setLinks({}); return undefined; } // eski (bekor qilingan) havola qolib ketmasin
    let alive = true;
    const names = PAY_METHODS.filter((n) => (available || []).includes(n) && fits(n));
    setLinks(Object.fromEntries(names.map((n) => [n, { state: 'loading' }])));
    names.forEach((n) => {
      api.getPaymentLink(orderId, n)
        .then((data) => { if (alive) setLinks((p) => ({ ...p, [n]: { state: 'ready', data } })); })
        .catch((e) => { if (alive) setLinks((p) => ({ ...p, [n]: { state: 'error', code: e?.code, message: e?.message } })); });
    });
    return () => { alive = false; };
    // availKey — massiv har renderda yangi bo'lgani uchun matn kaliti
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId, availKey, attempt]);

  const options = useMemo(() => buildPayOptions(available, links), [availKey, links]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tanlov: mijoz tanlagani tayyor bo'lsa — o'sha, aks holda birinchi tayyori (Click)
  useEffect(() => {
    const cur = options.find((o) => o.name === selected);
    // 'loading' ham saqlanadi — mijoz usul bosqichida tanlagan tizim havola kelguncha o'chib ketmasin
    if (cur?.status === 'ready' || cur?.status === 'loading') return;
    const f = firstReady(options);
    if (f !== selected) setSelected(f);
  }, [options, selected]);

  const sel = options.find((o) => o.name === selected && o.status === 'ready') || null;
  const loadingAny = options.some((o) => o.status === 'loading');
  const failed = nothingPayable(options);
  const sum = displayAmount(options, amount);

  // Tanlangan tizimga o'tkazish. Paynet: ilova havolasi bo'lsa to'g'ridan-to'g'ri ochiladi (raqam nusxalanadi),
  // havola bo'lmasa — ko'rsatma ko'rsatiladi (ochadigan joy yo'q).
  const go = (o) => {
    onChoose?.(o.name);
    if (o.name !== 'paynet') { openUrl(o.link.url); return; }
    if (!o.link.url) { setStep('paynet'); return; }
    navigator.clipboard?.writeText(String(o.link.orderId)).catch(() => {});
    openUrl(paynetOpenUrl(o.link.url, o.link.orderId));
  };

  const paynet = options.find((o) => o.name === 'paynet' && o.status === 'ready')?.link || null;

  const copyNumber = async () => {
    haptic();
    try {
      await navigator.clipboard.writeText(String(paynet?.orderId || ''));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* ruxsat yo'q — raqam ekranda turadi */ }
  };

  // Buyurtma yaratilgach havola kelishi bilan tanlangan tizim O'ZI ochiladi (bir marta)
  useEffect(() => {
    if (!orderId || !submitted || autoOpened.current) return;
    const o = options.find((x) => x.name === submitted);
    if (o?.status !== 'ready') return;
    autoOpened.current = true;
    go(o);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId, submitted, options]);

  const method = choose?.method;
  const locked = Boolean(orderId);              // buyurtma yaratilgan — naqdga o'tib bo'lmaydi (ikkinchi buyurtma bo'lardi)
  const busy = Boolean(choose?.submitting);
  const cash = method === 'cash' && choose.cashAllowed && !choose.cashLocked;
  const card = !choose || (method === 'card' && choose.cardEnabled);

  // Qator nega o'chiq: null — tanlash mumkin
  const why = (name) => {
    if (!(available || []).includes(name)) return 'soon';
    if (name !== 'click' && choose?.groupCount > 1) return 'group';
    if (!locked) return null;
    if (!fits(name)) return choose ? null : 'other'; // usul oynasida almashtirish mumkin
    return options.find((o) => o.name === name)?.status === 'error' ? 'error' : null;
  };
  const provider = card ? (PAY_METHODS.find((n) => n === selected && !why(n)) || PAY_METHODS.find((n) => !why(n)) || null) : null;
  // Yaratilgan buyurtmadan boshqa usul tanlangan: bosilganda eskisi bekor qilinib, yangisi yaratiladi
  const stale = locked && Boolean(choose) && (cash || (Boolean(provider) && !fits(provider)));
  const fresh = !locked || stale;
  // Shu buyurtma ichida boshqa tizim tanlansa, havola tanlovga mos bo'lsin
  const chosen = options.find((o) => o.name === provider && o.status === 'ready') || null;
  const linkReady = !fresh && Boolean(chosen);
  const ready = !busy && (fresh ? !choose?.blocked && (cash || Boolean(provider)) : linkReady);

  const subOf = (name) => {
    const w = why(name);
    if (w === 'group') return t('pickPayGroupOnly');
    if (w === 'error') return t('pickPayError');
    if (w === 'other') return t('pickPayOtherOrder');
    return t(`pickPay_${name}_sub`);
  };

  const submit = () => {
    haptic();
    if (!fresh) { if (chosen) go(chosen); return; } // bosish ICHIDA — iOS bloklamaydi
    if (provider) setSelected(provider);
    setSubmitted(provider);
    autoOpened.current = false;
    if (stale) choose.onSwitch({ provider });
    else choose.onSubmit({ provider });
  };

  const label = busy ? t('sendingLabel')
    : fresh && choose?.blocked === 'calculating' ? t('addrPriceCalculating')
      : cash ? t('payOrderCash')
        : !provider ? t('pickPayChoose')
          : !fresh && !linkReady && loadingAny ? t('payPreparing')
            : t('payVia').replace('{name}', PAY_LOGOS[provider].label);

  const total = !choose ? sum : locked && !stale ? sum : choose.total;

  return (
    <div className="ocm-overlay" onClick={onClose}>
      <div className="ocm-sheet pp-sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" data-testid="pay-picker">
        <div className="ocm-handle" />

        {step === 'pick' ? (
          <>
            <div className="ocm-head">
              {choose?.onBack && !locked ? (
                <button type="button" onClick={choose.onBack} className="ocm-close" aria-label={t('back')} disabled={busy}>
                  <Icon name="arrowLeft" size={18} color="var(--ink)" />
                </button>
              ) : (
                <div className="ocm-head__icon"><Icon name="wallet" size={20} color="var(--brand)" /></div>
              )}
              <div className="ocm-head__title">{t('pickPayTitle')}</div>
              <button type="button" onClick={onClose} className="ocm-close" aria-label={t('close')} disabled={busy}>
                <Icon name="x" size={16} color="var(--muted)" />
              </button>
            </div>

            {total != null && (
              <div className="pp-total">
                <span>{t('payTotal')}</span>
                <b>{formatSom(total)}</b>
              </div>
            )}

            {choose && (
              <div className="co-paylist pp-methods">
                {choose.cashAllowed && (
                  <PayMethodCard
                    testId="co-pay-cash"
                    locked={choose.cashLocked}
                    active={cash}
                    disabled={busy}
                    onClick={choose.cashLocked ? choose.onCashLocked : () => { haptic(); choose.onMethod('cash'); }}
                    media={<CashArt />}
                    title={t('payCashTitle')}
                    sub={choose.cashLocked ? t('cashLockedSub') : t('payCashSub')}
                  />
                )}
                <PayMethodCard
                  testId="co-pay-card"
                  active={card}
                  disabled={!choose.cardEnabled || busy}
                  onClick={() => { haptic(); choose.onMethod('card'); }}
                  media={<CardStackArt />}
                  title={t('payCardTitle')}
                  sub={choose.cardNote || t('payCardSub')}
                />
              </div>
            )}

            {card && (
              <div className={`pp-list ${choose ? 'pp-list--sub' : ''}`} role="radiogroup" aria-label={t('pickPayTitle')}>
                {PAY_METHODS.map((name) => {
                  const w = why(name);
                  const active = !w && name === provider;
                  const loading = locked && !w && fits(name) && options.find((o) => o.name === name)?.status === 'loading';
                  return (
                    <button
                      key={name}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      disabled={Boolean(w) || busy}
                      data-testid={`pay-picker-${name}`}
                      onClick={() => { haptic(); setSelected(name); }}
                      className={`pp-row ${active ? 'is-active' : ''} ${w ? 'is-off' : ''}`}
                    >
                      <PayLogo name={name} className="pp-row__logo" />
                      <span className="pp-row__body">
                        <span className="pp-row__title">{PAY_LOGOS[name].label}</span>
                        <span className="pp-row__sub">{subOf(name)}</span>
                      </span>
                      <span className="pp-row__end" aria-hidden="true">
                        {loading ? <span className="pp-spin" />
                          : w === 'soon' ? <span className="pp-pill">{t('pickPaySoon')}</span>
                            : active ? <CheckBadge /> : w ? null : <span className="co-pay__radio" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {!fresh && provider === 'paynet' && paynet?.url && (
              <div className="pp-code pp-code--inline">
                <div className="pp-code__row">
                  <span className="pp-code__label">{t('paynetOrderNo')}</span>
                  <button type="button" className="pp-code__copy" onClick={copyNumber} data-testid="pay-picker-copy">
                    <Icon name={copied ? 'check' : 'copy'} size={15} color="var(--brand)" />
                    <span>{copied ? t('paynetCopied') : t('paynetCopy')}</span>
                  </button>
                </div>
                <div className="pp-code__value" data-testid="pay-picker-order">{paynet.orderId}</div>
              </div>
            )}

            {!fresh && failed && (
              <div className="pp-error">
                <span>{t('paymentConnectionFailed')}</span>
                <button type="button" className="pp-error__retry" onClick={() => { haptic(); setAttempt((a) => a + 1); }}>
                  {t('pickPayRetry')}
                </button>
              </div>
            )}

            <div className="ocm-actions pp-actions">
              <button
                type="button"
                onClick={submit}
                disabled={!ready}
                className={`ocm-btn ocm-btn--primary ${busy || (!fresh && loadingAny) ? 'is-wait' : ''}`}
                data-testid="pay-picker-pay"
              >
                {label}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="ocm-head">
              <button onClick={() => { haptic(); setStep('pick'); }} className="ocm-close" aria-label={t('back')}>
                <Icon name="arrowLeft" size={18} color="var(--ink)" />
              </button>
              <div className="ocm-head__title pp-head__title">
                <PayLogo name="paynet" className="pp-head__logo" />
              </div>
              <button onClick={onClose} className="ocm-close" aria-label={t('close')}>
                <Icon name="x" size={16} color="var(--muted)" />
              </button>
            </div>

            <p className="pp-hint">{t('paynetSheetHint')}</p>

            <div className="pp-code">
              <div className="pp-code__row">
                <span className="pp-code__label">{t('paynetOrderNo')}</span>
                <button type="button" className="pp-code__copy" onClick={copyNumber} data-testid="pay-picker-copy">
                  <Icon name={copied ? 'check' : 'copy'} size={15} color="var(--brand)" />
                  <span>{copied ? t('paynetCopied') : t('paynetCopy')}</span>
                </button>
              </div>
              <div className="pp-code__value" data-testid="pay-picker-order">{paynet?.orderId}</div>
              <div className="pp-code__row pp-code__row--sum">
                <span className="pp-code__label">{t('paynetAmount')}</span>
                <b>{formatSom(paynet?.amount)}</b>
              </div>
            </div>

            <div className="ocm-actions pp-actions">
              <button type="button" onClick={onClose} className="ocm-btn ocm-btn--primary">{t('paynetDone')}</button>
            </div>
          </>
        )}

        {!cash && (
          <p className="pp-note">
            <Icon name="lock" size={14} color="var(--muted)" />
            <span>{t('pickPaySaved')}</span>
          </p>
        )}
      </div>
    </div>
  );
}
