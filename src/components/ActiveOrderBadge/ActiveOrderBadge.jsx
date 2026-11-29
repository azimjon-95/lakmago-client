import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useOrders } from '@/store/orders';
import { useT } from '@/i18n';
import { Icon } from '@/components/Icon';
import './ActiveOrderBadge.css';

/*
 * ═══ "SIZNIÑ BUYURTMAÑIZ" NIŞONI ═══
 * Buyurtma berilgaç boş sahifada çiqadi; bosilsa şu buyurtmaniñ kuzatuv sahifasi ochiladi.
 *
 *  • Holat JONLI almaşadi (soket + davriy sŏrov — hooks/useActiveOrderSync): Tasdiq kutilmoqda →
 *    Qabul qilindi → Tayyorlanmoqda → Tayyor → Yŏlda. Almaşganda matn tepaga siljib ŏzgaradi,
 *    ikonka sakraydi, nişon bir lahza yaltirab oladi, pastdagi 5 bosqiçli çiziq tŏlib boradi.
 *  • Buyurtma YAKUNLANSA yoki bekor qilinsa — nişon kŏrinmaydi (qaytib çiqmaydi).
 *  • Sahifa yañilansa ham çiqib turadi — faol buyurtma serverdan tiklanadi.
 *  Kŏriniş joyi (faqat boş sahifa) — App.jsx FloatingLayer.
 */
const STAGES = [
  { key: 'pending', i18n: 'orderPending', icon: 'clock' },
  { key: 'accepted', i18n: 'orderAccepted', icon: 'check' },
  { key: 'preparing', i18n: 'orderPreparing', icon: 'flame' },
  { key: 'ready', i18n: 'orderReady', icon: 'bag' },
  { key: 'delivering', i18n: 'orderDelivering', icon: 'scooter' },
];
const FINISHED = ['delivered', 'cancelled'];

/** Sub-buyurtmaning bosqichi (haqiqiy holatdan) */
function stageOf(sub) {
  const raw = sub.rawStatus || sub.status;
  const i = STAGES.findIndex((s) => s.key === raw);
  if (i >= 0) return i;
  if (sub.status === 'accepted') return 1;
  return 1;
}

export function ActiveOrderBadge() {
  const navigate = useNavigate();
  const activeOrder = useOrders((s) => s.activeOrder);
  const t = useT();
  const subs = activeOrder?.subOrders || [];
  const open = subs.filter((s) => !FINISHED.includes(s.rawStatus || s.status));

  // Bir neçta restoran bŏlsa — eñ "orqada" turgani kŏrsatiladi
  const stage = open.length ? Math.min(...open.map(stageOf)) : -1;
  const prev = useRef(stage);
  const [changed, setChanged] = useState(0);
  useEffect(() => {
    if (stage >= 0 && prev.current >= 0 && stage !== prev.current) {
      setChanged((n) => n + 1);          // key ŏzgaradi → animatsiya qayta işga tuşadi
    }
    prev.current = stage;
  }, [stage]);

  // Hammasi yakunlañan / buyurtma yŏq — nişon yŏq
  if (!activeOrder || !open.length) return null;

  const cur = STAGES[stage];
  const goTrack = () => {
    const s = open[0];
    navigate(s?.backendId ? `/order/track/${s.backendId}` : '/order/track');
  };

  return (
    <button
      type="button"
      className={`aob${changed ? ' aob--flash' : ''}`}
      key={`aob-${changed}`}
      onClick={goTrack}
      aria-live="polite"
    >
      <span className="aob__row">
        <span className="aob__icon" key={cur.key}>
          <Icon name={cur.icon} size={20} color="#fff" strokeWidth={2.4} />
        </span>
        <span className="aob__text">
          <span className="aob__title">{t('yourOrder')}</span>
          <span className="aob__status" key={cur.key}>
            <i className="aob__live" aria-hidden="true" />
            {t(cur.i18n)}
          </span>
        </span>
        <span className="aob__arrow" aria-hidden="true">›</span>
      </span>
      <span className="aob__bar" aria-hidden="true">
        {STAGES.map((s, i) => (
          <span key={s.key} className={`aob__seg${i < stage ? ' is-done' : ''}${i === stage ? ' is-now' : ''}`} />
        ))}
      </span>
    </button>
  );
}
