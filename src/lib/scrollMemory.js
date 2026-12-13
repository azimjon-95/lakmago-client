import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { takeResumeScroll } from './resumeState.js';

/*
 * ═══════════════════════════════════════════════════════════
 * SCROLL XOTIRASI — «orqaga» qaytganda mijoz AYNAN o'z joyiga qaytadi
 * ═══════════════════════════════════════════════════════════
 *
 * Muammo (2026-12, qayta takrorlangan): bosh sahifada pastga tushib (3544 px) restoranga
 * kirib, orqaga qaytilsa — 1541 px ga tushardi. Sabab: brauzerning o'z tiklashi (`auto`)
 * popstate paytida ishlaydi, bosh sahifa hali chizilmagan, sahifa balandligi — QISQA
 * restoran sahifasiniki → joy "qisilib" qolardi. Mijoz ro'yxatda joyini yo'qotadi va
 * ilova "qayta yuklandi"dek tuyuladi.
 *
 * Yechim (Instagram/Wolt kabi ilovalardagi xatti-harakat):
 *   • history.scrollRestoration = 'manual' — brauzer aralashmaydi
 *   • har bir tarix yozuvi (location.key) uchun joy eslab qolinadi (xotira + sessionStorage —
 *     WebView qayta yuklansa ham)
 *   • POP (orqaga/oldinga) → eslangan joyga, sahifa YETARLI balandlikka yetguncha kutib
 *     (lazy sahifa, rasm, kesh) — ko'pi bilan RESTORE_TIMEOUT_MS; mijoz o'zi aylantirsa — to'xtaydi
 *   • yangi sahifa (PUSH/REPLACE, yo'l o'zgarsa) → tepadan (eski ScrollToTop qoidasi)
 *   • ?filtr o'zgarishi (yo'l bir xil) — tegilmaydi
 */

const STORE_KEY = 'lokma_scroll_v1';
const MAX_ENTRIES = 60;
export const RESTORE_TIMEOUT_MS = 2500;

const mem = new Map();
let loaded = false;

function load() {
  if (loaded) return;
  loaded = true;
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORE_KEY) || '[]');
    if (Array.isArray(saved)) saved.forEach(([k, y]) => { if (typeof k === 'string' && Number.isFinite(y)) mem.set(k, y); });
  } catch { /* bloklangan / buzilgan — xotirasiz ishlaymiz */ }
}

let flushTimer = 0;
function flush() {
  clearTimeout(flushTimer);
  flushTimer = setTimeout(() => {
    try { sessionStorage.setItem(STORE_KEY, JSON.stringify([...mem.entries()].slice(-MAX_ENTRIES))); } catch { /* to'la / bloklangan */ }
  }, 250);
}

export function saveScroll(key, y) {
  if (!key) return;
  load();
  mem.delete(key);                       // oxiriga — eng yangilar saqlanadi
  mem.set(key, Math.max(0, Math.round(y || 0)));
  while (mem.size > MAX_ENTRIES) mem.delete(mem.keys().next().value);
  flush();
}

export function readScroll(key) {
  load();
  return mem.has(key) ? mem.get(key) : null;
}

/**
 * Sof qaror (test qilinadi): eslangan joyga hozir borish mumkinmi, kutish kerakmi yoki to'xtash.
 * @returns 'scroll' | 'wait' | 'stop'
 */
export function restoreStep({ target, maxScroll, elapsed, userMoved, timeoutMs = RESTORE_TIMEOUT_MS }) {
  if (userMoved) return 'stop';
  if (maxScroll >= target - 2) return 'scroll';
  if (elapsed >= timeoutMs) return 'scroll';   // vaqt tugadi — iloji boricha yaqin joyga
  return 'wait';
}

/** Eslangan joyga — sahifa yetarli balandlikka yetguncha kadrma-kadr kutadi. Bekor qilish funksiyasini qaytaradi. */
export function restoreTo(target) {
  if (typeof window === 'undefined') return () => {};
  const started = performance.now();
  let userMoved = false;
  let raf = 0;
  const stopByUser = () => { userMoved = true; };
  const opts = { passive: true, capture: true };
  window.addEventListener('touchstart', stopByUser, opts);
  window.addEventListener('wheel', stopByUser, opts);
  window.addEventListener('keydown', stopByUser, opts);
  const cleanup = () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('touchstart', stopByUser, opts);
    window.removeEventListener('wheel', stopByUser, opts);
    window.removeEventListener('keydown', stopByUser, opts);
  };
  const tick = () => {
    const el = document.scrollingElement || document.documentElement;
    const maxScroll = el.scrollHeight - window.innerHeight;
    const step = restoreStep({ target, maxScroll, elapsed: performance.now() - started, userMoved });
    if (step === 'stop') { cleanup(); return; }
    if (step === 'scroll') {
      window.scrollTo(0, Math.min(target, Math.max(0, maxScroll)));
      // Rasm/kesh keyinroq kelib balandlik o'zgarsa — yana bir necha kadr tekshiramiz
      if (Math.abs(window.scrollY - target) <= 2 || performance.now() - started >= RESTORE_TIMEOUT_MS) { cleanup(); return; }
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return cleanup;
}

/** Router ichida bitta marta (App.jsx). Eski ScrollToTop o'rnida. */
export function ScrollMemory() {
  const location = useLocation();
  const type = useNavigationType();
  const keyRef = useRef(location.key);
  const pathRef = useRef(location.pathname);
  const first = useRef(true);

  // Brauzerning o'z tiklashi — o'chiq (u popstate paytida, sahifa chizilmasdan ishlaydi)
  useLayoutEffect(() => {
    try { if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual'; } catch { /* */ }
  }, []);

  // Joriy yozuvning joyi doim yangilanib turadi (sahifadan ketish paytida o'qishga hojat yo'q —
  // POP'da DOM allaqachon almashgan bo'ladi)
  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      // Oyna ochiq (lib/scrollLock.js: body position:fixed) — window.scrollY vaqtincha 0, bu haqiqiy joy emas
      if (document.body?.style.position === 'fixed') return;
      if (raf) return;
      raf = requestAnimationFrame(() => { raf = 0; if (document.body?.style.position !== 'fixed') saveScroll(keyRef.current, window.scrollY); });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); };
  }, []);

  /*
   * useLayoutEffect — DOM almashgan zahoti, keyingi kadrdan OLDIN: sahifa almashganda brauzer
   * scroll'ni qisib yuborgan hodisa eski yozuvga (uning to'g'ri joyi ustiga) yozilib qolmasin.
   */
  useLayoutEffect(() => {
    const prevPath = pathRef.current;
    keyRef.current = location.key;
    pathRef.current = location.pathname;

    if (first.current) {
      first.current = false;
      // Ilova OS tomonidan yopilib qayta ochilgan (lib/resumeState.js) — o'sha joyga
      const y = takeResumeScroll(location.pathname + location.search);
      if (y > 0) return restoreTo(y);
      const saved = readScroll(location.key);       // WebView qayta yuklangan (sessionStorage)
      if (saved > 0) return restoreTo(saved);
      return undefined;
    }

    if (type === 'POP') {
      const saved = readScroll(location.key);
      if (saved !== null) return restoreTo(saved);
      return undefined;
    }

    if (location.pathname !== prevPath) {
      try { window.scrollTo(0, 0); } catch { /* DOM yo'q */ }
    }
    return undefined;
  }, [location.key]); // eslint-disable-line react-hooks/exhaustive-deps

  return null;
}
