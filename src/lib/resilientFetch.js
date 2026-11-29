/*
 * ═══════════════════════════════════════════════════════════
 * ÇIDAMLI FETCH — SERVER JAVOB BERMASA OSILIB QOLMASIN
 * ═══════════════════════════════════════════════════════════
 *
 * MUAMMO: oddiy `fetch` da vaqt çegarasi YŎQ. Server qayta
 * işga tuşayotganda (pm2 reload), tarmoq uzilganda yoki server
 * juda sekin javob berganda sŏrov ÇEKSIZ kutadi — ekranda
 * aylanuvçi belgi abadiy qoladi va foydalanuvçi heç narsa
 * qila olmaydi.
 *
 * YEÇIM — ikki himoya:
 *
 *   1) VAQT ÇEGARASI (standart 15 s). Undan keyin sŏrov
 *      tŏxtatiladi va tuşunarli xato qaytadi — sahifa
 *      "Qayta uriniş" holatiga ŏtadi, osilib qolmaydi.
 *
 *   2) QAYTA URINIŞ — faqat ŎQIŞ sŏrovlarida (GET/HEAD).
 *      Server qayta işga tuşayotgan paytda (502/503/504 yoki
 *      tarmoq xatosi) 2 marta, oraliq bilan qayta uriniladi.
 *      Qayta işga tuşiş odatda bir neça soniya — foydalanuvçi
 *      buni sezmay qoladi.
 *
 *      YOZIŞ sŏrovlari (POST/PATCH/PUT/DELETE) HEÇ QAÇON
 *      qayta yuborilmaydi: buyurtma yoki tŏlov ikki marta
 *      yaratilib qolişi mumkin.
 *
 * Taşqi `signal` (masalan sahifadan çiqilganda bekor qiliş)
 * avvalgidek işlaydi — u vaqt çegarasi bilan birlashtiriladi.
 */

const DEFAULT_TIMEOUT_MS = 15000;
const RETRY_DELAYS_MS = [700, 1800];
const RETRY_STATUSES = new Set([502, 503, 504]);
const SAFE_METHODS = new Set(['GET', 'HEAD']);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Bitta uriniş — vaqt çegarasi bilan. */
async function attempt(url, init, timeoutMs, outerSignal) {
  const ctrl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; ctrl.abort(); }, timeoutMs);

  // Taşqi bekor qiliş — içki sŏrovni ham tŏxtatadi
  const onOuterAbort = () => ctrl.abort();
  if (outerSignal) {
    if (outerSignal.aborted) ctrl.abort();
    else outerSignal.addEventListener('abort', onOuterAbort, { once: true });
  }

  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } catch (e) {
    if (timedOut) {
      const err = new Error('Server javob bermadi. Birozdan keyin qayta urinib kŏriñ');
      err.kind = 'timeout';
      err.name = 'TimeoutError';
      throw err;
    }
    throw e;
  } finally {
    clearTimeout(timer);
    outerSignal?.removeEventListener?.('abort', onOuterAbort);
  }
}

/**
 * @param {string} url
 * @param {RequestInit & { timeoutMs?: number, retries?: number }} [init]
 * @returns {Promise<Response>}
 */
export async function resilientFetch(url, init = {}) {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, retries, signal, ...rest } = init;
  const method = String(rest.method || 'GET').toUpperCase();
  const maxRetries = SAFE_METHODS.has(method)
    ? (retries ?? RETRY_DELAYS_MS.length)
    : 0;

  for (let i = 0; ; i++) {
    try {
      const res = await attempt(url, rest, timeoutMs, signal);
      // Server qayta işga tuşmoqda — ŏqiş sŏrovini qayta urinamiz
      if (RETRY_STATUSES.has(res.status) && i < maxRetries) {
        await sleep(RETRY_DELAYS_MS[i] ?? 2000);
        continue;
      }
      return res;
    } catch (e) {
      // Foydalanuvçi ŏzi bekor qildi — qayta urinmaymiz
      if (e?.name === 'AbortError' || signal?.aborted) throw e;
      if (i >= maxRetries) throw e;
      await sleep(RETRY_DELAYS_MS[i] ?? 2000);
    }
  }
}
