import { useEffect, useState } from 'react';
import { api, getAuthToken } from '@/api';
import { useT } from '@/i18n';
import { formatSom } from '@/lib/utils';
import { haptic } from '@/lib/telegram';
import './CheckoutRewards.css';

/*
 * ═══ CHECKOUT: PROMOKOD VA BONUS BALANSI ═══ (server: services/rewards.js)
 * Admin yoqmaguncha UMUMAN ko'rinmaydi (GET /bonus/config). Bu yerdagi summa faqat OLDINDAN ko'rsatish:
 * serverga faqat kod va ishlatmoqchi bo'lgan bonus yuboriladi, yakuniy chegirmani server hisoblaydi.
 * Chegirmalar faqat taomlar summasiga; yetkazish va xizmat haqi alohida qoladi.
 * Guest-first: kod qo'llashda kirish so'raladi (ensureAuth), ochilishda hech narsa so'ralmaydi.
 *
 * value: { promo: { code, discount } | null, bonus: number }
 */
let configPromise = null;
const loadConfig = () => {
  if (!configPromise) configPromise = api.getBonusConfig().catch(() => { configPromise = null; return null; });
  return configPromise;
};

export function useBonusConfig() {
  const [cfg, setCfg] = useState(null);
  useEffect(() => { let on = true; loadConfig().then((c) => on && setCfg(c)); return () => { on = false; }; }, []);
  return cfg;
}

/* Promokod bloki belgilari (faqat ko'rinish) */
const PromoBadge = () => (
  <svg viewBox="0 0 40 40" width="100%" height="100%">
    <defs><linearGradient id="pbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFA43A" /><stop offset="1" stopColor="#F55A00" /></linearGradient></defs>
    <path d="M6 8.5a3 3 0 0 1 3-3h10.6a3 3 0 0 1 2.1.9l12 12a3 3 0 0 1 0 4.2l-9.1 9.1a3 3 0 0 1-4.2 0l-12-12a3 3 0 0 1-.9-2.1V8.5z" fill="url(#pbg)" />
    <circle cx="13" cy="13" r="2.4" fill="#fff" />
    <path d="M17.5 26.5l9-9" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
    <circle cx="18.8" cy="18.2" r="1.8" fill="none" stroke="#fff" strokeWidth="1.8" />
    <circle cx="25.6" cy="25" r="1.8" fill="none" stroke="#fff" strokeWidth="1.8" />
  </svg>
);
const TicketIcon = () => (
  <svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3.5 8.2A1.7 1.7 0 0 1 5.2 6.5h13.6a1.7 1.7 0 0 1 1.7 1.7v1.6a2.2 2.2 0 0 0 0 4.4v1.6a1.7 1.7 0 0 1-1.7 1.7H5.2a1.7 1.7 0 0 1-1.7-1.7v-1.6a2.2 2.2 0 0 0 0-4.4V8.2z" />
    <path d="M9.2 9.6v4.8M13.8 9.2l-3 5.6" />
  </svg>
);
const Chevron = () => (
  <svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 15l6-6 6 6" /></svg>
);
const CheckMark = () => (
  <svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5.5 12.5l4.2 4.2L18.5 8" /></svg>
);

export function CheckoutRewards({ foodTotal, value, onChange, ensureAuth }) {
  const t = useT();
  const cfg = useBonusConfig();
  const [code, setCode] = useState(value.promo?.code || '');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [balance, setBalance] = useState(0);
  const [bonusOn, setBonusOn] = useState(value.bonus > 0);
  const [bonusAmount, setBonusAmount] = useState(value.bonus || 0);
  const [open, setOpen] = useState(true);   // faqat ko'rinish: promokod maydonini yig'ish

  const authed = Boolean(getAuthToken());
  useEffect(() => {
    if (!cfg?.walletEnabled || !authed) return;
    api.getBonusMe().then((r) => setBalance(Math.max(0, Math.trunc(r?.balance || 0)))).catch(() => {});
  }, [cfg?.walletEnabled, authed]);

  const promoDiscount = value.promo ? Math.min(value.promo.discount, foodTotal) : 0;
  const maxBonus = Math.max(0, Math.min(balance, foodTotal - promoDiscount));

  // Savat yoki promokod o'zgarsa — bonus chegaradan oshmasin
  useEffect(() => {
    if (!bonusOn) { if (value.bonus) onChange({ ...value, bonus: 0 }); return; }
    const v = Math.min(bonusAmount || maxBonus, maxBonus);
    if (v !== value.bonus) onChange({ ...value, bonus: v });
  }, [bonusOn, bonusAmount, maxBonus]); // eslint-disable-line react-hooks/exhaustive-deps

  // Savat summasi o'zgarsa promokod qayta tekshiriladi (minimal summa / foiz)
  useEffect(() => {
    if (!value.promo) return;
    const id = setTimeout(() => apply(value.promo.code, true), 400);
    return () => clearTimeout(id);
  }, [foodTotal]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!cfg || (!cfg.promoEnabled && !cfg.walletEnabled)) return null;

  async function apply(raw = code, silent = false) {
    const c = String(raw || '').trim().toUpperCase();
    if (!c) return;
    setErr('');
    if (!silent) haptic();
    if (!getAuthToken()) {
      const ok = await ensureAuth?.();
      if (!ok) return;
    }
    setBusy(true);
    try {
      const r = await api.checkPromo(c, Math.round(foodTotal));
      onChange({ ...value, promo: { code: r.code, discount: r.discount } });
      setCode(r.code);
    } catch (e) {
      onChange({ ...value, promo: null });
      setErr(promoErrorText(t, e));
    } finally { setBusy(false); }
  }

  const remove = () => { haptic(); setErr(''); setCode(''); onChange({ ...value, promo: null }); };

  return (
    <section className="co-rewards" aria-label={t('rewardsTitle')}>
      {cfg.promoEnabled && (
        <div className={`co-promo${value.promo ? ' is-applied' : ''}${err ? ' has-error' : ''}`}>
          {/* Sarlavha: chegirma belgisi + nom + izoh; yig'ish/ochish faqat ko'rinish (holat va logikaga tegmaydi) */}
          <button type="button" className="co-promo__head" onClick={() => setOpen((o) => !o)} aria-expanded={open || Boolean(value.promo)}>
            <span className="co-promo__badge" aria-hidden="true"><PromoBadge /></span>
            <span className="co-promo__head-text">
              <span className="co-promo__label">{t('promoCodeLabel')}</span>
              <span className="co-promo__sub">{t('promoSubtitle')}</span>
            </span>
            <span className={`co-promo__chev${open || value.promo ? ' is-open' : ''}`} aria-hidden="true"><Chevron /></span>
          </button>
          {(open || value.promo) && (value.promo ? (
            <div className="co-promo__applied" role="status">
              <span className="co-promo__check" aria-hidden="true"><CheckMark /></span>
              <div className="co-promo__applied-text">
                <div className="co-promo__applied-title">{t('promoApplied')}</div>
                <div className="co-promo__applied-sub"><b>{value.promo.code}</b></div>
              </div>
              <div className="co-promo__saved">
                <span>{t('promoSavedLabel')}</span>
                <b>−{formatSom(promoDiscount)}</b>
              </div>
              <button type="button" className="co-promo__remove" onClick={remove} aria-label={t('promoRemove')}>✕</button>
            </div>
          ) : (
            <form className="co-promo__row" onSubmit={(e) => { e.preventDefault(); apply(); }}>
              <span className="co-promo__field">
                <span className="co-promo__field-ic" aria-hidden="true"><TicketIcon /></span>
                <input
                  className={`co-promo__input ${err ? 'is-error' : ''}`}
                  value={code}
                  onChange={(e) => { setErr(''); setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 40)); }}
                  placeholder="LOKMA-XXXXXX"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="done"
                  aria-label={t('promoCodeLabel')}
                  aria-invalid={Boolean(err)}
                />
              </span>
              <button type="submit" className="co-promo__apply" disabled={busy || code.trim().length < 4}>
                {busy ? '…' : t('promoApply')}
              </button>
            </form>
          ))}
          {err && <div className="co-promo__error" role="alert">{err}</div>}
        </div>
      )}

      {cfg.walletEnabled && authed && balance > 0 && (
        <div className="co-wallet">
          <button type="button" role="switch" aria-checked={bonusOn} className={`co-wallet__row ${bonusOn ? 'is-on' : ''}`}
            onClick={() => { haptic(); setBonusOn((v) => !v); if (!bonusOn) setBonusAmount(maxBonus); }} disabled={maxBonus <= 0}>
            <span className="co-wallet__icon" aria-hidden="true">🎁</span>
            <span className="co-wallet__text">
              <span className="co-wallet__title">{t('useBonusBalance')}</span>
              <span className="co-wallet__sub">{t('bonusBalanceLabel')}: {formatSom(balance)}</span>
            </span>
            <span className={`co-wallet__toggle ${bonusOn ? 'is-on' : ''}`}><span className="co-wallet__knob" /></span>
          </button>
          {bonusOn && maxBonus > 0 && (
            <div className="co-wallet__amount">
              <label className="co-wallet__amount-label" htmlFor="co-bonus-amount">{t('bonusAmountLabel')}</label>
              <div className="co-wallet__amount-row">
                <input id="co-bonus-amount" inputMode="numeric" className="co-promo__input"
                  value={bonusAmount ? formatSom(bonusAmount).replace(/[^\d\s]/g, '').trim() : ''}
                  onChange={(e) => setBonusAmount(Math.min(maxBonus, Number(e.target.value.replace(/\D/g, '')) || 0))} />
                <button type="button" className="co-wallet__max" onClick={() => setBonusAmount(maxBonus)}>{t('bonusUseAll')}</button>
              </div>
              <div className="co-wallet__hint">{t('bonusMaxHint')}: {formatSom(maxBonus)}</div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

const PROMO_KEYS = {
  PROMO_NOT_FOUND: 'promoErrNotFound',
  PROMO_USED: 'promoErrUsed',
  PROMO_EXPIRED: 'promoErrExpired',
  PROMO_PAUSED: 'promoErrPaused',
  PROMO_MIN_AMOUNT: 'promoErrMinAmount',
  PROMO_NOT_APPLICABLE: 'promoErrNotApplicable',
  PROMO_DISABLED: 'promoErrDisabled',
  BONUS_INSUFFICIENT: 'bonusErrInsufficient',
};

/** Server xatosini mijoz tilida (kod bo'yicha); minimal summa server xabaridan olinadi. */
export function promoErrorText(t, e) {
  const key = PROMO_KEYS[e?.code];
  if (!key) return e?.status === 429 ? t('promoErrTooMany') : (e?.message || t('promoErrNotFound'));
  if (e.code === 'PROMO_MIN_AMOUNT') {
    const m = String(e.message || '').match(/([\d\s]+)\s*so/);
    return m ? `${t(key)}: ${m[1].trim()} ${t('som')}` : t(key);
  }
  return t(key);
}

export const isRewardError = (e) => Boolean(PROMO_KEYS[e?.code]);
