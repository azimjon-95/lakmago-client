/*
 * ═══════════════════════════════════════════════════════════
 * CLIENT SESSION + SO'ROV IMZOSI (lakmago-server docs/API-XAVFSIZLIK.md)
 * ═══════════════════════════════════════════════════════════
 *
 * Ilova ochilganda JIMGINA (guest-first: mijozdan HECH NARSA so'ralmaydi) serverdan qisqa muddatli
 * "rasmiy ilova" sessiyasi olinadi: { clientToken, sigKey }. Keyin har API so'roviga:
 *   X-Lokma-Session  clientToken
 *   X-Lokma-Ts       server vaqti bo'yicha unix soniya (telefon soati noto'g'ri bo'lsa ham)
 *   X-Lokma-Nonce    tasodifiy 16 bayt (hex) — bir martalik
 *   X-Lokma-Sig      HMAC-SHA256(sigKey, METHOD \n yo'l+query \n ts \n nonce \n sha256(tana))  — base64url
 *
 * XAVFSIZ ORQAGA MOSLIK:
 *   • Eski server (endpoint yo'q, 404) — bu modul jim o'chadi, so'rovlar avvalgidek ketadi.
 *   • Sessiya olinmasa (internet, xato) — so'rov baribir yuboriladi (server monitor rejimida o'tkazadi;
 *     enforce rejimida 401 CLIENT_PROOF_REQUIRED → api/index.js sessiyani yangilab BIR marta qayta uradi).
 *   • WebCrypto yo'q (juda eski WebView) — imzosiz.
 * Imzo har urinishda YANGIDAN hisoblanadi (resilientFetch qayta urinsa nonce takrorlanmaydi).
 */
const MODE_KEY = 'lokma_cs_mode_v1';
const RENEW_BEFORE_MS = 90_000;
const FETCH_TIMEOUT_MS = 6000;

const state = { token: '', sigKey: '', exp: 0, skewMs: 0, unsupported: false, inflight: null, failedAt: 0 };

const subtle = () => (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.getRandomValues === 'function' ? crypto.subtle : null);
const readMode = () => { try { return localStorage.getItem(MODE_KEY) || ''; } catch { return ''; } };
const writeMode = (m) => { try { if (m) localStorage.setItem(MODE_KEY, m); } catch { /* */ } };

/** Server "enforce" ekanini oldingi ochilishdan bilamizmi — bilsak, birinchi so'rovdan oldin sessiya kutiladi */
export const serverEnforces = () => readMode() === 'enforce';
export const hasSession = () => Boolean(state.token) && state.exp - RENEW_BEFORE_MS > Date.now();
export const sessionState = () => ({ ...state, inflight: Boolean(state.inflight) });

function telegramInitData() {
  try { return window.Telegram?.WebApp?.initData || ''; } catch { return ''; }
}

/**
 * Sessiyani olish/yangilash. Bir vaqtda bitta so'rov (dedup). Xato — jim (null).
 * @param {{ apiBase: string, force?: boolean, info?: () => { channel: string, deviceId: string } }} o
 *   info — kanal va qurilma ID (api/index.js: lib/clientInfo.js + anonim viewerId)
 */
export async function ensureClientSession({ apiBase, force = false, info: getInfo = () => ({ channel: 'web', deviceId: '' }) }) {
  if (state.unsupported) return null;
  if (!force && hasSession()) return state;
  if (state.inflight) return state.inflight;
  // Ketma-ket xatoda serverni bombardimon qilmaslik (10 s)
  if (!force && state.failedAt && Date.now() - state.failedAt < 10_000) return null;

  state.inflight = (async () => {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = setTimeout(() => ctrl?.abort(), FETCH_TIMEOUT_MS);
    try {
      const info = getInfo() || {};
      const channel = info.channel || 'web';
      const body = { clientType: channel, deviceId: info.deviceId || '' };
      if (channel === 'telegram') body.initData = telegramInitData();
      const t0 = Date.now();
      const res = await fetch(`${apiBase}/auth/client-session`, {
        method: 'POST', signal: ctrl?.signal,
        headers: { 'Content-Type': 'application/json', 'X-Lokma-Client': channel },
        body: JSON.stringify(body),
      });
      if (res.status === 404) { state.unsupported = true; return null; }  // eski server
      if (!res.ok) { state.failedAt = Date.now(); return null; }
      const j = await res.json();
      if (!j?.clientToken || !j?.sigKey) { state.failedAt = Date.now(); return null; }
      const rtt = Date.now() - t0;
      state.token = j.clientToken;
      state.sigKey = j.sigKey;
      state.exp = Date.now() + Math.max(60, Number(j.expiresIn) || 900) * 1000;
      if (Number.isFinite(j.now)) state.skewMs = j.now + rtt / 2 - Date.now();
      state.failedAt = 0;
      writeMode(j.modes?.gate === 'enforce' || j.modes?.signature === 'enforce' ? 'enforce' : 'monitor');
      return state;
    } catch {
      state.failedAt = Date.now();
      return null;
    } finally {
      clearTimeout(timer);
      state.inflight = null;
    }
  })();
  return state.inflight;
}

/** Server "eski timestamp" desa — soat farqini qayta o'lchash uchun sessiyani yangilaymiz */
export function invalidateClientSession() { state.token = ''; state.sigKey = ''; state.exp = 0; }

const enc = (s) => new TextEncoder().encode(s);
const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
function b64url(buf) {
  let s = ''; const a = new Uint8Array(buf);
  for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64urlToBytes(s) {
  const b = atob(String(s).replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  const out = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
  return out;
}

/**
 * Brauzer aynan nima yuborishini imzolaymiz: URL parser'dan o'tgan yo'l+query (kodlangan), API bazasining
 * yo'l qismisiz (server ham '/api' dan keyingi qismni tekshiradi).
 */
export function signingPath(apiBase, path, origin = (typeof location !== 'undefined' ? location.href : 'http://localhost/')) {
  const full = new URL(`${apiBase}${path}`, origin);
  const basePath = new URL(apiBase.endsWith('/') ? apiBase : `${apiBase}/`, origin).pathname.replace(/\/$/, '');
  const p = full.pathname.startsWith(basePath) ? full.pathname.slice(basePath.length) || '/' : full.pathname;
  return `${p}${full.search}`;
}

/** Shu urinish uchun header'lar (sessiya yo'q yoki WebCrypto yo'q — bo'sh obyekt) */
export async function signedHeaders({ apiBase, method = 'GET', path, body }) {
  if (!state.token || state.exp <= Date.now()) return {};   // muddati o'tgan token yuborilmaydi
  const s = subtle();
  const h = { 'X-Lokma-Session': state.token };
  if (!s || !state.sigKey) return h;
  try {
    const ts = String(Math.floor((Date.now() + state.skewMs) / 1000));
    const nb = new Uint8Array(16); crypto.getRandomValues(nb);
    const nonce = hex(nb);
    const bodyHash = typeof body === 'string' ? hex(await s.digest('SHA-256', enc(body)))
      : (body ? 'multipart' : 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    const canon = `${String(method).toUpperCase()}\n${signingPath(apiBase, path)}\n${ts}\n${nonce}\n${bodyHash}`;
    const key = await s.importKey('raw', b64urlToBytes(state.sigKey), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const sig = b64url(await s.sign('HMAC', key, enc(canon)));
    return { ...h, 'X-Lokma-Ts': ts, 'X-Lokma-Nonce': nonce, 'X-Lokma-Sig': sig };
  } catch {
    return h;
  }
}

/** Testlar uchun */
export function _setSessionForTest(v) { Object.assign(state, v); }
export function _resetForTest() { Object.assign(state, { token: '', sigKey: '', exp: 0, skewMs: 0, unsupported: false, inflight: null, failedAt: 0 }); }
