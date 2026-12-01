import { useT } from '@/i18n';
import { formatSom } from '@/lib/utils';
import './GroupPaymentLine.css';

/*
 * Bir nechta restoran + bitta karta to'lovi: umumiy to'lov qatori.
 * Server (`paymentGroup`, services/customerOrderView.js → attachPaymentGroups) beradi.
 *
 * MUHIM: faqat TO'LOV va QAYTARISH holati umumiy. Har restoran buyurtmasining holati MUSTAQIL — `orders[].status`
 * (bittasi bekor bo'lishi boshqalariga ta'sir qilmaydi). Faqat server aytgan holat ko'rsatiladi: "to'landi" yoki
 * "qaytarildi" deb o'zimizcha taxmin qilinmaydi (qaytarish — admin tasdiqlaguncha "kutilmoqda").
 */
const PAY_KEY = { pending: 'groupPayPending', paid: 'groupPayPaid', cancelled: 'groupPayCancelled' };
const REFUND_KEY = { refund_pending: 'groupRefundPending', partially_refunded: 'groupRefundPartial', refunded: 'groupRefunded' };

export default function GroupPaymentLine({ group, currentOrderId, statusLabel }) {
  const t = useT();
  if (!group || !Array.isArray(group.orders) || group.orders.length < 2) return null;
  return (
    <div className="grp-pay" data-testid="group-payment">
      <div className="grp-pay__head">
        <span className="grp-pay__title">{t('groupPayTitle')}</span>
        <span className="grp-pay__total">{formatSom(group.total)}</span>
      </div>
      <div className="grp-pay__state">
        {t(PAY_KEY[group.paymentStatus] || 'groupPayPending')}
        {REFUND_KEY[group.refundStatus] ? ` · ${t(REFUND_KEY[group.refundStatus])}` : ''}
      </div>
      <ul className="grp-pay__list">
        {group.orders.map((o) => (
          <li key={o.id} className={`grp-pay__item ${String(o.id) === String(currentOrderId) ? 'is-current' : ''}`}>
            <span className="grp-pay__rest">{o.restaurantName}</span>
            <span className="grp-pay__status">{statusLabel ? statusLabel(o.status) : o.status}</span>
            <span className="grp-pay__sum">{formatSom(o.total)}</span>
          </li>
        ))}
      </ul>
      <div className="grp-pay__note">{t('groupIndependentNote')}</div>
    </div>
  );
}
