/**
 * ═══ QULF EKRANIDAGI JONLI BLOK — iOS Live Activity (Dynamic Island) ═══
 *
 * Yandex Go uslubida: «🛵 ~7 daqiqada yetib keladi», kuryer ismi, yo'l chizig'ida skuter. Ilova yopiq/telefon qulflangan
 * bo'lsa ham server APNs orqali yangilaydi (services/orderPush.js → pushLiveUpdate), yetkazilganda yopadi.
 *
 * Native: ios/App/App/LiveActivityPlugin.swift (+ LokmaGoLiveActivity vidjet kengaytmasi). iOS 16.2+; eski build/iOS va
 * Android/veb — jim hech narsa qilmaydi (Android'da server o'zgaruvchan bildirishnoma yuboradi).
 * ActivityKit bloki FAQAT ilova oldingi planda turganda ochiladi — shuning uchun kuryer yo'lga chiqqanini ilova ichida
 * ko'rgan zahoti (kuzatuv sahifasi yoki ogohlantirish) chaqiriladi.
 */
import { Capacitor, registerPlugin } from '@capacitor/core';
import { api } from '@/api';

const LA = registerPlugin('LiveActivity');
const started = new Set();
let listening = false;

const available = () => {
  try { return Capacitor.getPlatform() === 'ios' && Capacitor.isPluginAvailable('LiveActivity'); } catch { return false; }
};

async function listen() {
  if (listening) return;
  listening = true;
  try {
    // Token keyinroq keladi (va almashishi mumkin) — har safar serverga
    await LA.addListener('pushToken', (e) => {
      if (!e?.orderId || !e?.token) return;
      api.setLiveActivity(e.orderId, { token: e.token, environment: e.environment || null }).catch(() => {});
    });
    // Mijoz blokni o'zi yopdi — server yangilashni to'xtatadi
    await LA.addListener('ended', (e) => {
      if (!e?.orderId) return;
      started.delete(e.orderId);
      api.setLiveActivity(e.orderId, { token: '' }).catch(() => {});
    });
  } catch { listening = false; }
}

/** Sof: ko'rsatiladigan holat (Swift ContentState bilan bir xil kalitlar). */
export function activityState({ status = 'delivering', etaMin = null, courierName = '', progress = 0, label = '', arrived = false } = {}) {
  return {
    status,
    etaMin: Number.isFinite(etaMin) ? Math.max(0, Math.round(etaMin)) : -1,
    courierName: String(courierName || '').slice(0, 40),
    progress: Math.max(0, Math.min(1, Number(progress) || 0)),
    label: String(label || ''),
    arrived: Boolean(arrived),
  };
}

/** Kuryer yo'lda: blokni ochadi (bir marta) yoki yangilaydi. */
export async function showCourierActivity(orderId, { restaurantName = '', ...st } = {}) {
  if (!orderId || !available()) return false;
  await listen();
  const state = activityState(st);
  try {
    if (started.has(orderId)) { await LA.update({ orderId, state }); return true; }
    const r = await LA.start({ orderId, restaurantName: String(restaurantName || '').slice(0, 40), state });
    if (r?.started) started.add(orderId);
    return Boolean(r?.started);
  } catch { return false; }
}

/** Yetkazildi / bekor: blok yopiladi. */
export async function endCourierActivity(orderId, status = 'delivered') {
  if (!orderId || !available()) return;
  started.delete(orderId);
  try { await LA.end({ orderId, state: activityState({ status, etaMin: 0, progress: status === 'delivered' ? 1 : 0, arrived: status === 'delivered' }) }); } catch { /* */ }
}
