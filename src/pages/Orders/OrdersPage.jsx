import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '@/components/Icon';
import { BottomNav } from '@/components/BottomNav';
import { api } from '@/api';
import { getSocket, joinUserRoom } from '@/lib/socket';
import { useUser } from '@/store/user';
import { formatSom, formatUzDate } from '@/lib/utils';
import { GiftLines } from '@/components/GiftBonus/GiftBonus';
import { useT } from '@/i18n';
import { haptic } from '@/lib/telegram';
import './Orders.css';

// Buyurtma holatlari — bosqichma-bosqich
const FLOW = ['pending', 'accepted', 'preparing', 'ready', 'delivering', 'delivered'];

const STATUS = {
  awaiting_payment: { label: "Tŏlov kutilmoqda", icon: 'card', color: 'var(--info)' },
  pending: { label: 'Tasdiq kutilmoqda', icon: 'clock', color: 'var(--info)' },
  accepted: { label: 'Qabul qilindi', icon: 'check', color: 'var(--success)' },
  preparing: { label: 'Tayyorlanmoqda', icon: 'flame', color: 'var(--brand)' },
  ready: { label: 'Tayyor', icon: 'bag', color: 'var(--success)' },
  delivering: { label: "Yŏlda", icon: 'scooter', color: 'var(--brand)' },
  delivered: { label: 'Yetkazildi', icon: 'check', color: 'var(--success)' },
  cancelled: { label: 'Bekor qilindi', icon: 'x', color: 'var(--danger)' },
};

// Faol = hali yetkazilmagan va bekor qilinmagan.
// 'awaiting_payment' bu yerga UMUMAN kirmaydi — u rŏyxatga
// tushishdan oldin butunlay filtrlanadi (pastda, `visible`).
const isActive = (s) => !['delivered', 'cancelled'].includes(s);

function fmtDate(d) {
  const date = new Date(d);
  const today = new Date();
  const isToday = date.toDateString() === today.toDateString();
  const time = date.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit', hour12: false });
  if (isToday) return `Bugun, ${time}`;
  const yesterday = new Date(today.getTime() - 86400000);
  if (date.toDateString() === yesterday.toDateString()) return `Kecha, ${time}`;
  return `${formatUzDate(date)}, ${time}`;
}

/*
 * Oxirgi rŏyxat XOTIRADA (foydalanuvchi bŏyiça): menyudan qaytib kirilganda «Yuklanmoqda...» bŏş ekrani ŏrniga
 * rŏyxat DARHOL kŏrinadi (Telegram kabi), yañisi fonda olinadi. Diskka yozilmaydi; boşqa akkauntga kŏrinmaydi.
 */
let ordersCache = { uid: null, list: null };

export function OrdersPage() {
  const navigate = useNavigate();
  const t = useT();
  const userId = useUser((s) => s.user?._id || s.user?.id);
  const cached = ordersCache.list && ordersCache.uid === (userId || null) ? ordersCache.list : null;
  const [orders, setOrdersState] = useState(cached || []);
  const [loading, setLoading] = useState(!cached);
  const uidRef = useRef(userId || null);
  uidRef.current = userId || null;
  const setOrders = useCallback((next) => {
    setOrdersState((prev) => {
      const v = typeof next === 'function' ? next(prev) : next;
      ordersCache = { uid: uidRef.current, list: v };
      return v;
    });
  }, []);
  const [openId, setOpenId] = useState(null);

  const load = useCallback(() => {
    api.getMyOrders()
      .then((list) => setOrders(Array.isArray(list) ? list : []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [setOrders]);

  useEffect(() => { load(); }, [load]);

  /*
   * ═══ JONLI YAÑILANIŞ ═══
   *
   * Restoran buyurtmani qabul qilsa yoki holat ŏzgarsa, rŏyxat
   * ŏzi yañilanadi va telefon yeñil tebranadi — mijoz ekraña
   * qaramayotgan bŏlişi mumkin.
   *
   * Tebraniş faqat HAQIQIY ŏzgarişda bŏladi: bir xil holat
   * qayta kelsa (masalan qayta ulanişda) jim ŏtadi.
   */
  const lastStatus = useRef({});

  useEffect(() => {
    if (!userId) return;
    const socket = getSocket();
    joinUserRoom(userId);

    const refresh = (data) => {
      const id = data?.orderId;
      const status = data?.status;
      const changed = !id || lastStatus.current[id] !== status;
      if (id && status) lastStatus.current[id] = status;
      if (changed) haptic('soft');
      load();
    };

    socket.on('order:status', refresh);
    return () => socket.off('order:status', refresh);
  }, [userId, load]);

  /*
   * ═══ BU SAHIFA — FAQAT KUZATUV ═══
   *
   * Buyurtmalar bŏlimi endi sof TARIX/HOLAT ekrani: bekor
   * qiliş, ŏçiriş va tŏlovni davom ettiriş tugmalari
   * YŎQ. Bu qaror ataylab:
   *
   *   - Tŏlov FAQAT Savat sahifasida boshlanadi. Bu yerda
   *     "tŏlovni davom ettiriş" tugmasi bŏlişi ikki xil
   *     tŏlov yŏlini yaratardi va aynan şu tugma orqali
   *     notŏğri provayder (Payme) çaqirilib, "payme hali
   *     ulanmagan" xatosi çiqardi — bu yerda umuman yŏq edi.
   *
   *   - Karta bilan tŏlanadigan buyurtma pul YEÇILMAGUNÇA
   *     bu rŏyxatda UMUMAN kŏrinmaydi. `awaiting_payment`
   *     holati aynan şuni bildiradi: karta tanlañan, lekin
   *     pul hali yechilmagan. Bunday buyurtma restoraña ham
   *     kŏrinmaydi (server: restaurantPanel.js). Pul yeçilgaç
   *     server holatni 'pendinğ ga ŏtkazadi va şu payt
   *     buyurtma HAM şu yerda, HAM restoranda paydo bŏladi —
   *     ikkalasi bir vaqtda, bitta haqiqat manbaidan (tŏlov
   *     webhook'i).
   *
   *   - Naqd buyurtma bu filtrga umuman tuşmaydi: u
   *     yaratilgandayoq 'pendinğ bilan boşlanadi (server:
   *     misc.js), ya'ni darhol kŏrinadi va darhol restoraña
   *     boradi — kartaga xos kutiş bosqiçi yŏq.
   */
  const visible = orders.filter((o) => o.status !== 'awaiting_payment');
  const active = visible.filter((o) => isActive(o.status));
  const past = visible.filter((o) => !isActive(o.status));

  const toggle = (id) => {
    haptic();
    setOpenId((cur) => (cur === id ? null : id));
  };

  if (loading) {
    return (
      <div className="app-shell orders">
        <header className="orders-header">{t('navOrders')}</header>
        <div className="orders-empty">{t('loading')}</div>
        <BottomNav />
      </div>
    );
  }

  if (visible.length === 0) {
    return (
      <div className="app-shell orders">
        <header className="orders-header">{t('navOrders')}</header>
        <div className="orders-empty">
          <Icon name="bag" size={56} color="var(--muted-2)" />
          <div className="orders-empty__title">{t('ordersEmptyTitle')}</div>
          <p className="orders-empty__hint">{t('ordersEmptyHint')}</p>
          <button onClick={() => navigate('/')} className="orders-empty__btn">
            {t('allRestaurants')}
          </button>
        </div>
        <BottomNav />
      </div>
    );
  }

  return (
    <div className="app-shell orders">
      <header className="orders-header">{t('navOrders')}</header>

      <div className="orders-list">
        {/* Faol buyurtmalar — yuqorida, ajralib turadi */}
        {active.length > 0 && (
          <>
            <div className="orders-section-label">
              <span className="orders-live-dot" /> {t('activeOrders')}
            </div>
            {active.map((o) => (
              <OrderCard
                key={o._id}
                order={o}
                open={false}
                // Faol buyurtma bosilsa — şu buyurtmaniñ kuzatuv sahifasi (xarita, kuryer, vaqt)
                onToggle={() => navigate(`/order/track/${o._id}`)}
                highlight
              />
            ))}
          </>
        )}

        {/* Tugagan buyurtmalar */}
        {past.length > 0 && (
          <>
            <div className="orders-section-label orders-section-label--muted">
              {t('orderHistory')}
            </div>
            {past.map((o) => (
              <OrderCard
                key={o._id}
                order={o}
                open={openId === o._id}
                onToggle={() => toggle(o._id)}
                onRepeat={() => navigate(`/restaurant/${o.restaurantId}`)}
              />
            ))}
          </>
        )}
      </div>

      <BottomNav />
    </div>
  );
}

// Bitta buyurtma kartasi — bosilsa tafsilot oçiladi
function OrderCard({ order: o, open, onToggle, onRepeat, highlight }) {
  /*
   * XATO TUZATILDI: bu komponent `t('dishes')` kabi tarjimalarni
   * işlatardi, lekin `t` ni heç qayerdan olmasdi. U faqat karta
   * OÇILGANDA (narxlar tafsiloti) render bŏlgani uçun xato
   * darhol emas, mijoz buyurtma ustiga bosganda çiqardi:
   * "ReferenceError: Can't find variable: t" — butun sahifa qulardi.
   *
   * `t` ni prop qilib uzatiş ham mumkin edi, lekin hook tŏğridan
   * işlatilgani ma'qul: çaqiruvçi joylarda unutib qoldiriş
   * xavfi yŏqoladi.
   */
  const t = useT();
  const st = STATUS[o.status] || STATUS.pending;
  const stepIndex = FLOW.indexOf(o.status);
  const itemCount = (o.items || []).reduce((s, i) => s + (i.quantity || 1), 0);

  return (
    <div className={`ord-card ${highlight ? 'ord-card--active' : ''}`}>
      <button onClick={onToggle} className="ord-card__head">
        <div className="ord-card__main">
          <div className="ord-card__top">
            <span className="ord-card__rest">{o.restaurantName}</span>
            <span className="ord-card__status" style={{ color: st.color }}>
              <Icon name={st.icon} size={13} color={st.color} /> {st.label}
            </span>
          </div>
          <div className="ord-card__meta">
            {fmtDate(o.createdAt)} · {itemCount} ta taom
          </div>
        </div>
        <div className="ord-card__right">
          <span className="ord-card__total">{formatSom(o.total)}</span>
          <Icon name={open ? 'chevronDown' : 'chevronRight'} size={17} color="var(--muted)" />
        </div>
      </button>

      {/* Bosqiç çiziği — faqat faol buyurtmada */}
      {highlight && stepIndex >= 0 && (
        <div className="ord-steps">
          {FLOW.slice(0, 5).map((s, i) => (
            <span
              key={s}
              className={`ord-steps__bar ${i <= stepIndex ? 'is-done' : ''}`}
            />
          ))}
        </div>
      )}

      {/* Tafsilot */}
      {open && (
        <div className="ord-card__body">
          <div className="ord-items">
            {(o.items || []).map((it, i) => (
              <div key={i} className="ord-item">
                <span className="ord-item__qty">{it.quantity}×</span>
                <span className="ord-item__name">{it.name}</span>
                <span className="ord-item__price">{formatSom(it.unitPrice * it.quantity)}</span>
              </div>
            ))}
            {/* LokmaGo sovğa-bonusi: mijozga bepul */}
            <GiftLines items={o.bonusItems} className="ord-gift" />
          </div>

          <div className="ord-sum">
            <div className="ord-sum__row">
              <span>{t('dishes')}</span><span>{formatSom(o.subtotal)}</span>
            </div>
            {o.deliveryFee > 0 && (
              <div className="ord-sum__row">
                <span>{t('delivery')}</span><span>{formatSom(o.deliveryFee)}</span>
              </div>
            )}
            {o.serviceFee > 0 && (
              <div className="ord-sum__row">
                <span>{t('serviceFee')}</span><span>{formatSom(o.serviceFee)}</span>
              </div>
            )}
            {o.bonusUsed > 0 && (
              <div className="ord-sum__row ord-sum__row--bonus">
                <span>{t('bonus')}</span><span>−{formatSom(o.bonusUsed)}</span>
              </div>
            )}
            <div className="ord-sum__row ord-sum__row--total">
              <span>{t('total')}</span><span>{formatSom(o.total)}</span>
            </div>
          </div>

          {o.address && (
            <div className="ord-card__addr">
              <Icon name="pin" size={14} color="var(--muted)" /> {o.address}
            </div>
          )}
          {o.fulfillment === 'pickup' && (
            <div className="ord-card__addr">
              <Icon name="bag" size={14} color="var(--muted)" /> Ŏzim olib ketaman
            </div>
          )}

          {/*
            Bekor qiliş va tŏlov tugmalari ATAYLAB YŎQ.
            Sabab yuqorida, sahifa boşidagi izohda ("BU SAHIFA
            — FAQAT KUZATUV"). Bekor qiliş kerak bŏlsa mijoz
            restoran/qŏllab-quvvatlash bilan boğlanadi —
            buyurtma allaqaçon oşxonaga ketgan bŏlişi
            mumkin va bir tugma bosiş bilan bekor qilinişi
            xavfli.
          */}

          {onRepeat && (
            <div className="ord-card__actions">
              <button onClick={onRepeat} className="ord-btn">
                Qayta buyurtma
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
