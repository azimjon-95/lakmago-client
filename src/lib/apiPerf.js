/*
 * ═══ ILOVA TOMONIDAN API TEZLIGI (jonli monitoring uchun) ═══
 * Mijoz HAQIQATAN qancha kutganini o'lchaydi (tarmoq + server) → 30 s da bitta paket POST /api/v1/app/perf.
 * Server buni Admin → Jonli monitoring'da kanal bo'yicha (ios / android / telegram / web) ko'rsatadi:
 * qayerda uzoq yuklanish, qayerda xato.
 *
 * Yengil: sekin (≥ 800 ms) va xato so'rovlar hammasi, qolgani 20% namuna; navbat ≤ 50; yuborish xatosi — jim.
 * Shaxsiy ma'lumot yuborilmaydi: faqat yo'l (so'rov parametrlarisiz), metod, vaqt, holat, tarmoq turi.
 */
export const SLOW_MS = 800;
export const SAMPLE = 0.2;
const MAX_QUEUE = 50;
const FLUSH_MS = 30_000;
const SKIP = /^\/(v1\/app\/perf|time)(\?|$)/;

let queue = [];
let timer = null;
let sender = null;

const netType = () => {
  try { return String(navigator.connection?.effectiveType || '').slice(0, 10); } catch { return ''; }
};

/** Sof: shu o'lchov navbatga tushadimi */
export function shouldKeep({ ms, status, ok }, rnd = Math.random) {
  if (!Number.isFinite(ms) || ms < 0) return false;
  if (ms >= SLOW_MS || ok === false || status === 0 || status >= 500) return true;
  return rnd() < SAMPLE;
}

/** @param send (items) => Promise — bir marta o'rnatiladi (api/index.js) */
export function setPerfSender(send) { sender = send; }

export function recordApiTiming({ path, method = 'GET', ms, status = 0, ok = true }, rnd = Math.random) {
  try {
    const p = String(path || '').split('?')[0];
    if (!p.startsWith('/') || SKIP.test(p.slice(0))) return false;
    if (!shouldKeep({ ms, status, ok }, rnd)) return false;
    if (queue.length >= MAX_QUEUE) queue.shift();
    queue.push({ path: p.slice(0, 200), method: String(method).toUpperCase(), ms: Math.round(ms), status, ok, net: netType() });
    if (!timer && sender) { timer = setTimeout(flushApiPerf, FLUSH_MS); timer?.unref?.(); }
    return true;
  } catch { return false; }
}

export async function flushApiPerf() {
  timer = null;
  if (!queue.length || !sender) return 0;
  const items = queue; queue = [];
  try { await sender(items); } catch { /* jim */ }
  return items.length;
}

export const _perfQueue = () => queue;
export function _resetPerf() { queue = []; if (timer) clearTimeout(timer); timer = null; sender = null; }

// Ilova yopilayotganda qolganini yuborish
try {
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', () => { flushApiPerf(); });
    document.addEventListener?.('visibilitychange', () => { if (document.visibilityState === 'hidden') flushApiPerf(); });
  }
} catch { /* */ }
