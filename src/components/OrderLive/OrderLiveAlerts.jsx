import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { useOrders } from '@/store/orders';
import { getSocket, trackOrder } from '@/lib/socket';
import { ORDER_PUSH_EVENT } from '@/lib/promoPush';
import { playOrderChime } from '@/lib/orderChime';
import { showCourierActivity, endCourierActivity } from '@/lib/liveActivity';
import { useI18n } from '@/i18n';
import { Icon } from '@/components/Icon';
import './OrderLive.css';

/*
 * ═══ «KURYER YO'LGA CHIQDI» — ILOVA ICHIDA (veb, Telegram, iOS/Android ilova ochiq bo'lsa) ═══
 * Faol buyurtmalar soketda kuzatiladi: holat 'delivering' bo'lsa — tepadan yumshoq banner + qisqa kuy + tebranish,
 * bosilsa — kuzatuv sahifasi (jonli xarita). 'delivered' — «Yetkazildi». Ilova yopiq/fonda bo'lsa — tizim push'i (server orderPush.js).
 * Bitta buyurtma × holat uchun bir marta (sessionStorage) — soket qayta ulansa yoki push ham kelsa takrorlanmaydi.
 */
const TXT = {
  uz: { delivering: ['Kuryer yo‘lga chiqdi', 'Buyurtmangizni olib kelyapti — xaritada kuzating'], delivered: ['Buyurtmangiz yetkazildi', 'Yoqimli ishtaha!'], open: 'Kuzatish', close: 'Yopish' },
  uzc: { delivering: ['Курьер йўлга чиқди', 'Буюртмангизни олиб келяпти — харитада кузатинг'], delivered: ['Буюртмангиз етказилди', 'Ёқимли иштаҳа!'], open: 'Кузатиш', close: 'Ёпиш' },
  ru: { delivering: ['Курьер в пути', 'Везёт ваш заказ — следите на карте'], delivered: ['Заказ доставлен', 'Приятного аппетита!'], open: 'Следить', close: 'Закрыть' },
};
const SHOWN_KEY = 'lokma_order_alerts_shown_v1';
const seen = () => { try { return new Set(JSON.parse(sessionStorage.getItem(SHOWN_KEY) || '[]')); } catch { return new Set(); } };
const markSeen = (k) => { try { const s = seen(); s.add(k); sessionStorage.setItem(SHOWN_KEY, JSON.stringify([...s].slice(-50))); } catch { /* */ } };

export function OrderLiveAlerts() {
  const { lang } = useI18n();
  const T = TXT[lang] || TXT.uz;
  const navigate = useNavigate();
  const loc = useLocation();
  const ids = useOrders((s) => (s.activeOrder?.subOrders || []).map((o) => o.backendId).filter(Boolean).join(','));
  const [alert, setAlert] = useState(null);       // { orderId, status, body? }
  const timer = useRef(0);

  const show = useCallback((orderId, status, body) => {
    if (!orderId || !['delivering', 'delivered'].includes(status)) return;
    const key = `${orderId}:${status}`;
    if (seen().has(key)) return;
    markSeen(key);
    setAlert({ orderId, status, body });
    playOrderChime();
    // iOS: ilova ochiq — qulf ekranidagi jonli blokni shu zahoti ochamiz (keyin server yangilaydi); yakunda yopiladi
    if (status === 'delivering') showCourierActivity(orderId, {});
    else endCourierActivity(orderId, status);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAlert(null), 8000);
  }, []);

  useEffect(() => {
    const list = ids ? ids.split(',') : [];
    if (!list.length) return undefined;
    const socket = getSocket();
    list.forEach(trackOrder);
    const onStatus = (d) => { if (d?.orderId && list.includes(String(d.orderId))) show(String(d.orderId), d.status); };
    const rejoin = () => list.forEach(trackOrder);
    socket.on('order:status', onStatus);
    socket.on('connect', rejoin);
    return () => { socket.off('order:status', onStatus); socket.off('connect', rejoin); };
  }, [ids, show]);

  // Ilova ochiq turganda kelgan push (native) — xuddi shu banner
  useEffect(() => {
    const on = (e) => show(String(e.detail?.orderId || ''), e.detail?.status, e.detail?.body);
    window.addEventListener(ORDER_PUSH_EVENT, on);
    return () => window.removeEventListener(ORDER_PUSH_EVENT, on);
  }, [show]);
  useEffect(() => () => clearTimeout(timer.current), []);

  if (!alert) return null;
  const [title, sub] = T[alert.status] || T.delivering;
  const onTrack = loc.pathname === `/order/track/${alert.orderId}`;
  const open = () => { setAlert(null); if (!onTrack) navigate(`/order/track/${alert.orderId}`); };
  return createPortal(
    <div className="olv" role="status" aria-live="polite">
      <button type="button" className={`olv__card is-${alert.status}`} onClick={open} data-testid="order-live-alert">
        <span className="olv__icon"><Icon name={alert.status === 'delivered' ? 'circleCheck' : 'scooter'} size={24} color="#fff" strokeWidth={2.3} /></span>
        <span className="olv__text"><b>{title}</b><small>{alert.body || sub}</small></span>
        {!onTrack && alert.status === 'delivering' && <span className="olv__cta">{T.open}</span>}
      </button>
      <button type="button" className="olv__x" aria-label={T.close} onClick={() => setAlert(null)}><Icon name="x" size={14} color="#6F6F69" /></button>
    </div>,
    document.body,
  );
}
