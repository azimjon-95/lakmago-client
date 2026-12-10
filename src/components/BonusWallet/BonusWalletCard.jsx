import { useEffect, useState } from 'react';
import { api } from '@/api';
import { useT } from '@/i18n';
import { formatSom } from '@/lib/utils';
import { haptic } from '@/lib/telegram';
import { useModalBackClose } from '@/hooks/useModalBackClose';
import './BonusWallet.css';

/*
 * ═══ PROFIL: BONUS BALANSI VA TARIXI ═══ (server: GET /bonus/me, /bonus/history — faqat O'Z balansi)
 * Admin bonus/keshbekni yoqmagan va balans 0 bo'lsa — umuman ko'rinmaydi.
 */
const TX_KEYS = {
  cashback: 'bonusTxCashback', cashback_revert: 'bonusTxCashbackRevert', spend: 'bonusTxSpend', spend_refund: 'bonusTxRefund',
  admin_credit: 'bonusTxAdminCredit', admin_debit: 'bonusTxAdminDebit', expire: 'bonusTxExpire', restaurant_bonus: 'bonusTxRestaurant',
};
const dt = (v) => (v ? new Date(v).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: '2-digit' }) : '');

export function BonusWalletCard() {
  const t = useT();
  const [me, setMe] = useState(null);
  const [open, setOpen] = useState(false);
  useEffect(() => { api.getBonusMe().then(setMe).catch(() => {}); }, []);
  if (!me) return null;
  const visible = me.balance > 0 || me.walletEnabled || me.cashback?.enabled;
  if (!visible) return null;
  const cb = me.cashback?.enabled ? (me.cashback.type === 'percent' ? `${me.cashback.value}%` : formatSom(me.cashback.value)) : '';

  return (
    <>
      <div className="bonus-card">
        <div className="bonus-card__top">
          <div className="bonus-card__icon" aria-hidden="true">🎁</div>
          <div className="bonus-card__text">
            <div className="bonus-card__label">{t('bonusBalanceYours')}</div>
            <div className="bonus-card__value">{formatSom(me.balance)}</div>
          </div>
        </div>
        {cb && <div className="bonus-card__hint">{t('bonusCashbackHint').replace('{v}', cb)}</div>}
        <button type="button" className="bonus-card__btn" onClick={() => { haptic(); setOpen(true); }}>{t('bonusHistory')}</button>
      </div>
      {open && <BonusHistorySheet onClose={() => setOpen(false)} />}
    </>
  );
}

function BonusHistorySheet({ onClose }) {
  const t = useT();
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(false);
  useModalBackClose(true, onClose);

  useEffect(() => {
    let on = true;
    setLoading(true); setErr(false);
    api.getBonusHistory(page)
      .then((r) => { if (!on) return; setItems((x) => (page === 1 ? r.items : [...x, ...r.items])); setPages(r.pages || 1); })
      .catch(() => on && setErr(true))
      .finally(() => on && setLoading(false));
    return () => { on = false; };
  }, [page]);

  return (
    <div className="bonus-sheet" role="dialog" aria-modal="true" aria-label={t('bonusHistory')}>
      <button type="button" className="bonus-sheet__backdrop" aria-label={t('close')} onClick={onClose} />
      <div className="bonus-sheet__panel">
        <div className="bonus-sheet__head">
          <span className="bonus-sheet__title">{t('bonusHistory')}</span>
          <button type="button" className="bonus-sheet__close" onClick={onClose} aria-label={t('close')}>✕</button>
        </div>
        <div className="bonus-sheet__body">
          {items.length === 0 && !loading && !err && <div className="bonus-sheet__empty">{t('bonusHistoryEmpty')}</div>}
          {err && <div className="bonus-sheet__empty">{t('bonusHistoryError')}</div>}
          <ul className="bonus-tx">
            {items.map((x) => (
              <li key={x.id} className="bonus-tx__item">
                <div className="bonus-tx__main">
                  <div className="bonus-tx__title">{t(TX_KEYS[x.type] || 'bonusTxSpend')}</div>
                  <div className="bonus-tx__sub">
                    {x.order ? `${x.order.restaurant || ''} ${x.order.number}`.trim() + ' · ' : ''}{dt(x.createdAt)}
                    {x.type === 'cashback' && x.expiresAt ? ` · ${t('bonusExpires')} ${dt(x.expiresAt)}` : ''}
                  </div>
                </div>
                <div className="bonus-tx__amounts">
                  <div className={`bonus-tx__amount ${x.amount > 0 ? 'is-plus' : ''}`}>{x.amount > 0 ? '+' : '−'}{formatSom(Math.abs(x.amount))}</div>
                  <div className="bonus-tx__after">{t('bonusRemaining')}: {formatSom(x.balanceAfter)}</div>
                </div>
              </li>
            ))}
          </ul>
          {loading && <div className="bonus-sheet__empty">…</div>}
          {!loading && page < pages && <button type="button" className="bonus-card__btn" onClick={() => setPage((p) => p + 1)}>{t('showMore')}</button>}
        </div>
      </div>
    </div>
  );
}
