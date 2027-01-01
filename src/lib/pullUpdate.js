/*
 * ═══ PASTGA TORTGANDA ILOVANING YANGI VERSIYASI ═══
 *
 * GitHub main → Vercel deploy → saytdagi index.html yangi hash'li JS faylga ishora qiladi. Mijoz pastga tortganda:
 *   • Telegram / veb — index.html keshsiz o'qiladi; asosiy JS boshqacha bo'lsa — yangi fayllar OLDINDAN yuklanadi,
 *     keyin sahifa parda ostida qayta ochiladi (oq chaqnashsiz: index.html #upd-boot).
 *   • iOS / Android ilova — mavjud jim yangilanish (lib/liveUpdate.js, sha256 tekshiruvi va native izi bilan).
 * Har qanday xato — jim: oddiy ma'lumot yangilanishi davom etadi. Bitta versiya uchun qayta yuklash FAQAT BIR MARTA
 * (CDN eskisini bersa ham cheksiz aylanmaydi).
 */
export const TRIED_KEY = 'lokma_web_update_tried_v1';
export const MARK_KEY = 'lokma_just_updated_v1';   // index.html ham o'qiydi
export const MARK_TTL_MS = 30000;

/** index.html matnidan: { main: '/assets/index-x.js', assets: [...] } | null */
export function parseIndex(html) {
  if (typeof html !== 'string') return null;
  const tags = html.match(/<(?:script|link)\b[^>]*>/gi) || [];
  const url = (t) => (/(?:src|href)="(\/assets\/[\w.-]+\.(?:js|css))"/i.exec(t) || [])[1];
  const main = url(tags.find((t) => /^<script/i.test(t) && /type="module"/i.test(t) && url(t)) || '');
  return main ? { main, assets: [...new Set(tags.map(url).filter(Boolean))] } : null;
}

/** Yangi versiya bormi (dev rejimi, buzuq javob, allaqachon urinilgan — yo'q) */
export function isNewer({ next, currentMain, tried }) {
  return Boolean(next?.main && /^\/assets\//.test(currentMain || '') && next.main !== currentMain && next.main !== tried);
}

const store = (kind) => { try { return window[kind]; } catch { return null; } };
const get = (kind, k) => { try { return store(kind)?.getItem(k) ?? null; } catch { return null; } };
const put = (kind, k, v) => { try { store(kind).setItem(k, v); return true; } catch { return false; } };

const currentMain = () => {
  const s = document.querySelector('script[type="module"][src]');
  try { return s ? new URL(s.src, window.location.href).pathname : ''; } catch { return ''; }
};

async function prepareWeb() {
  const res = await fetch(`/index.html?t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) return null;
  const next = parseIndex(await res.text());
  if (!isNewer({ next, currentMain: currentMain(), tried: get('sessionStorage', TRIED_KEY) })) return null;
  // Yangi fayllar keshga — qayta ochilish tez bo'lsin. Birortasi kelmasa yangilanish boshlanmaydi
  const got = await Promise.all(next.assets.map((u) => fetch(u).then(async (r) => { await r.arrayBuffer(); return r.ok && !/text\/html/.test(r.headers.get('content-type') || ''); })));
  if (got.includes(false)) return null;
  return async () => {
    if (!put('sessionStorage', TRIED_KEY, next.main)) return false; // belgi saqlanmasa aylanib qolish xavfi — yuklamaymiz
    window.location.reload();
    return true;
  };
}

async function prepareNative() {
  const [{ checkLiveUpdate, applyLiveNow }, { touchResume }] = await Promise.all([import('./liveUpdate'), import('./resumeState')]);
  if ((await checkLiveUpdate()) !== 'ready') return null;
  return () => { touchResume(); return applyLiveNow(); };
}

/** Yangi versiya tayyor bo'lsa — uni qo'llaydigan funksiya, aks holda null. Hech qachon xato otmaydi. */
export async function prepareAppUpdate({ native }) {
  try { return await (native ? prepareNative() : prepareWeb()); } catch { return null; }
}

/** Qayta ochilgach robot o'sha joyda «Ilova yangilandi!» deb kutib oladi */
export const markUpdated = (mark) => put('localStorage', MARK_KEY, JSON.stringify({ ...mark, at: Date.now() }));
export const clearUpdated = () => { try { localStorage.removeItem(MARK_KEY); } catch { /* */ } };
export function wasJustUpdated(now = Date.now()) {
  try { const at = JSON.parse(get('localStorage', MARK_KEY) || 'null')?.at; return Number.isFinite(at) && now - at >= 0 && now - at < MARK_TTL_MS; } catch { return false; }
}
