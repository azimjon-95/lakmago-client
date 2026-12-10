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

export function CheckoutRewards({ foodTotal, value, onChange, ensureAuth }) {
  const t = useT();
  const cfg = useBonusConfig();
  const [code, setCode] = useState(value.promo?.code || '');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [balance, setBalance] = useState(0);
  const [bonusOn, setBonusOn] = useState(value.bonus > 0);
  const [bonusAmount, setBonusAmount] = useState(value.bonus || 0);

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
        <div className="co-promo">
          <div className="co-promo__label">{t('promoCodeLabel')}</div>
          {value.promo ? (
            <div className="co-promo__applied" role="status">
              <span className="co-promo__check" aria-hidden="true">✓</span>
              <div className="co-promo__applied-text">
                <div className="co-promo__applied-title">{t('promoApplied')}</div>
                <div className="co-promo__applied-sub"><b>{value.promo.code}</b> · −{formatSom(promoDiscount)}</div>
              </div>
              <button type="button" className="co-promo__remove" onClick={remove} aria-label={t('promoRemove')}>✕</button>
            </div>
          ) : (
            <form className="co-promo__row" onSubmit={(e) => { e.preventDefault(); apply(); }}>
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
              <button type="submit" className="co-promo__apply" disabled={busy || code.trim().length < 4}>
                {busy ? '…' : t('promoApply')}
              </button>
            </form>
          )}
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
