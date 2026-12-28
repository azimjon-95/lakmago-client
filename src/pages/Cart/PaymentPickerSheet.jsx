import { useEffect, useMemo, useState } from 'react';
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
 * Ikki holat, bitta oyna:
 *   • `orderId` yo'q (`choose` berilgan) — Naqd yoki Karta tanlanadi, karta bo'lsa tizim (Click/Payme/Paynet).
 *     Buyurtma shundan keyin yaratiladi.
 *   • `orderId` bor — buyurtma 'awaiting_payment' (yoki "Davom ettirish"): havola olinadi va to'lanadi.
 *     Ikkinchi bosish ataylab: havola faqat bosish ichida ochiladi (iOS).
 * Mijoz shu yerda tizimni tanlaydi va to'laydi. Ilgari har tizimning alohida oynasi bor edi
 * (PaymentRedirectSheet, PaynetInstructionSheet) — endi bitta.
 *
 * O'zgarmagan qoidalar:
 *   • Savat to'lov tasdiqlanmaguncha TOZALANMAYDI (CLAUDE.md 3-qoida) — bu oyna savatga tegmaydi.
 *   • "Buyurtma qabul qilindi" DEYILMAYDI — pastda "to'lov tasdiqlangach restoranga yuboriladi".
 *   • Click havolasi mijoz BOSISHI ICHIDA ochiladi (openUrl) — shuning uchun havolalar oldindan olinadi.
 *   • To'lov holatini CartPage avvalgidek o'zi kuzatadi (pendingPayment + polling).
 */
export function PaymentPickerSheet({ orderId = null, amount, available, openUrl, onChoose, onClose, choose = null }) {
  const t = useT();
  useModalBackClose(true, onClose);

  const availKey = (available || []).join(',');
  const [links, setLinks] = useState({});
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState(null);
  const [step, setStep] = useState('pick'); // 'pick' | 'paynet'
  const [copied, setCopied] = useState(false);

  // Havolalarni oldindan olish (serverda hech narsa yozilmaydi — faqat havola/ko'rsatma)
  useEffect(() => {
    if (!orderId) return undefined;
    let alive = true;
    const names = PAY_METHODS.filter((n) => (available || []).includes(n));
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

  const pay = () => {
    if (!sel) return;
    haptic();
    onChoose?.(sel.name);
    if (sel.name === 'paynet') { setStep('paynet'); return; }
    openUrl(sel.link.url); // bosish ICHIDA — iOS bloklamaydi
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

  const openPaynet = async () => {
    haptic();
    try { await navigator.clipboard.writeText(String(paynet.orderId)); } catch { /* raqam ekranda */ }
    openUrl(paynetOpenUrl(paynet.url, paynet.orderId));
  };

  const subOf = (o) => {
    if (o.status === 'group') return t('pickPayGroupOnly');
    if (o.status === 'error') return t('pickPayError');
    return t(`pickPay_${o.name}_sub`);
  };

  if (!orderId && choose) {
    const { method, cashAllowed, cashLocked, cardEnabled, submitting, blocked } = choose;
    const card = method === 'card' && cardEnabled;
    const cash = method === 'cash' && cashAllowed && !cashLocked;
    // Bir nechta restoran: Paynet guruh buyurtmani qo'llamaydi
    const off = (name) => (!(available || []).includes(name) ? 'soon' : name === 'paynet' && choose.groupCount > 1 ? 'group' : null);
    const provider = card ? (PAY_METHODS.find((n) => n === selected && !off(n)) || (available || []).find((n) => !off(n))) : null;
    const ready = (cash || Boolean(provider)) && !blocked && !submitting;

    return (
      <div className="ocm-overlay" onClick={onClose}>
        <div className="ocm-sheet pp-sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" data-testid="pay-method">
          <div className="ocm-handle" />
          <div className="ocm-head">
            {choose.onBack && (
              <button type="button" onClick={choose.onBack} className="ocm-close" aria-label={t('back')} disabled={submitting}>
                <Icon name="arrowLeft" size={18} color="var(--ink)" />
              </button>
            )}
            <div className="ocm-head__title">{t('pickPayTitle')}</div>
            <button type="button" onClick={onClose} className="ocm-close" aria-label={t('close')} disabled={submitting}>
              <Icon name="x" size={16} color="var(--muted)" />
            </button>
          </div>

          <div className="pp-total">
            <span>{t('payTotal')}</span>
            <b>{formatSom(choose.total)}</b>
          </div>

          <div className="co-paylist pp-methods">
            {cashAllowed && (
              <PayMethodCard
                testId="co-pay-cash"
                locked={cashLocked}
                active={cash}
                disabled={submitting}
                onClick={cashLocked ? choose.onCashLocked : () => { haptic(); choose.onMethod('cash'); }}
                media={<CashArt />}
                title={t('payCashTitle')}
                sub={cashLocked ? t('cashLockedSub') : t('payCashSub')}
              />
            )}
            <PayMethodCard
              testId="co-pay-card"
              active={card}
              disabled={!cardEnabled || submitting}
              onClick={() => { haptic(); choose.onMethod('card'); }}
              media={<CardStackArt />}
              title={t('payCardTitle')}
              sub={choose.cardNote || t('payCardSub')}
            />
          </div>

          {card && (
            <div className="pp-list pp-list--sub" role="radiogroup" aria-label={t('payLogosLabel')}>
              {PAY_METHODS.map((name) => {
                const why = off(name);
                const active = !why && name === provider;
                return (
                  <button
                    key={name}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={Boolean(why) || submitting}
                    data-testid={`pay-picker-${name}`}
                    onClick={() => { haptic(); setSelected(name); }}
                    className={`pp-row ${active ? 'is-active' : ''} ${why ? 'is-off' : ''}`}
                  >
                    <PayLogo name={name} className="pp-row__logo" />
                    <span className="pp-row__body">
                      <span className="pp-row__title">{PAY_LOGOS[name].label}</span>
                      <span className="pp-row__sub">{why === 'group' ? t('pickPayGroupOnly') : t(`pickPay_${name}_sub`)}</span>
                    </span>
                    <span className="pp-row__end" aria-hidden="true">
                      {why === 'soon' ? <span className="pp-pill">{t('pickPaySoon')}</span>
                        : active ? <CheckBadge /> : why ? null : <span className="co-pay__radio" />}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="ocm-actions pp-actions">
            <button
              type="button"
              className="ocm-btn ocm-btn--primary"
              disabled={!ready}
              data-testid="pay-method-submit"
              onClick={() => { haptic(); if (provider) setSelected(provider); choose.onSubmit(); }}
            >
              {submitting ? t('sendingLabel')
                : blocked === 'calculating' ? t('addrPriceCalculating')
                  : cash ? t('payOrderCash') : provider ? t('payContinue') : t('pickPayChoose')}
            </button>
          </div>

          {card && (
            <p className="pp-note">
              <Icon name="lock" size={14} color="var(--muted)" />
              <span>{t('pickPaySaved')}</span>
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="ocm-overlay" onClick={onClose}>
      <div className="ocm-sheet pp-sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" data-testid="pay-picker">
        <div className="ocm-handle" />

        {step === 'pick' ? (
          <>
            <div className="ocm-head">
              <div className="ocm-head__icon"><Icon name="wallet" size={20} color="var(--brand)" /></div>
              <div className="ocm-head__title">{t('pickPayTitle')}</div>
              <button onClick={onClose} className="ocm-close" aria-label={t('close')}>
                <Icon name="x" size={16} color="var(--muted)" />
              </button>
            </div>

            {sum != null && (
              <div className="pp-total">
                <span>{t('payTotal')}</span>
                <b>{formatSom(sum)}</b>
              </div>
            )}

            <div className="pp-list" role="radiogroup" aria-label={t('pickPayTitle')}>
              {options.map((o) => {
                const ready = o.status === 'ready';
                const active = ready && o.name === selected;
                return (
                  <button
                    key={o.name}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={!ready}
                    data-testid={`pay-picker-${o.name}`}
                    onClick={() => { haptic(); setSelected(o.name); }}
                    className={`pp-row ${active ? 'is-active' : ''} ${!ready ? 'is-off' : ''}`}
                  >
                    <PayLogo name={o.name} className="pp-row__logo" />
                    <span className="pp-row__body">
                      <span className="pp-row__title">{PAY_LOGOS[o.name].label}</span>
                      <span className="pp-row__sub">{subOf(o)}</span>
                    </span>
                    <span className="pp-row__end" aria-hidden="true">
                      {o.status === 'loading' ? <span className="pp-spin" />
                        : o.status === 'soon' ? <span className="pp-pill">{t('pickPaySoon')}</span>
                          : active ? <CheckBadge /> : ready ? <span className="co-pay__radio" /> : null}
                    </span>
                  </button>
                );
              })}
            </div>

            {failed && (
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
                onClick={pay}
                disabled={!sel}
                className={`ocm-btn ocm-btn--primary ${!sel && loadingAny ? 'is-wait' : ''}`}
                data-testid="pay-picker-pay"
              >
                {sel ? t('payVia').replace('{name}', PAY_LOGOS[sel.name].label) : loadingAny ? t('payPreparing') : t('pickPayChoose')}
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
              {paynet?.url ? (
                <button type="button" onClick={openPaynet} className="ocm-btn ocm-btn--primary" data-testid="pay-picker-open-paynet">
                  {t('paynetOpen')}
                </button>
              ) : (
                <button type="button" onClick={onClose} className="ocm-btn ocm-btn--primary">{t('paynetDone')}</button>
              )}
            </div>
          </>
        )}

        <p className="pp-note">
          <Icon name="lock" size={14} color="var(--muted)" />
          <span>{t('pickPaySaved')}</span>
        </p>
      </div>
    </div>
  );
}
