import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useSection } from '@/store/section';
import { getStartParam, setTelegramSurfaceColor } from '@/lib/telegram';

/*
 * ═══ OXIRGI BŎLIM XOTIRASI: Lokma Go / Lokma Market / Lokma Tŏyxonalari ═══
 *
 * Mijoz qaysi bŏlimda bŏlsa, qurilma eslab qoladi (localStorage) va ilova keyiñi safar şu bŏlimniñ
 * boş sahifasini ochadi. Qŏlda almaştirsa — xotira yangilanadi.
 *
 * Qoidalar:
 *  • Faqat bŏlimniñ BOŞ sahifasi eslanadi ('/', '/market', aynan '/weddings'). Boşqa sahifalar (taom, savat…)
 *    xotirani ŏzgartirmaydi.
 *  • Tiklaş faqat ilova '/' da oçilganda va çuqur havola (startapp / push) YŎQ bŏlganda — havola doim ustun.
 *  • Heç narsa sŏralmaydi, ilovani bloklamaydi (guest-first, 2-qoida).
 */
const KEY = 'lokma_last_home_v1';
const PATHS = { go: '/', market: '/market', weddings: '/weddings' };

const WSURF_KEY = 'lokma_wedding_surface_v1';
export function readWeddingSurface() {
  try { const v = localStorage.getItem(WSURF_KEY); return /^#[0-9a-f]{6}$/i.test(v || '') ? v : '#1E1A16'; } catch { return '#1E1A16'; }
}
export function saveWeddingSurface(color) {
  try { if (/^#[0-9a-f]{6}$/i.test(color)) localStorage.setItem(WSURF_KEY, color); } catch { /* bloklangan */ }
}

export function homeOfPath(pathname) {
  if (pathname === '/') return 'go';
  if (pathname === '/market') return 'market';
  if (pathname === '/weddings') return 'weddings';
  return null;
}

export function readLastHome() {
  try {
    const v = localStorage.getItem(KEY);
    return Object.prototype.hasOwnProperty.call(PATHS, v) ? v : 'go';
  } catch { return 'go'; }
}

export function rememberHome(pathname) {
  const h = homeOfPath(pathname);
  if (!h) return;
  try { if (localStorage.getItem(KEY) !== h) localStorage.setItem(KEY, h); } catch { /* bloklangan */ }
}

/** Render'dan OLDIN (main.jsx): ilova '/' da oçilgan bŏlsa va çuqur havola bŏlmasa — oxirgi bŏlimga ŏtkazadi. */
export function restoreLastHome() {
  try {
    if (typeof window === 'undefined' || window.location.pathname !== '/') return;
    if (getStartParam()) return;
    const h = readLastHome();
    if (h === 'go') return;
    useSection.getState().setSection(h === 'market' ? 'market' : 'go');
    // Tŏyxonalar: Telegram tepa qismi oxirgi marta kŏrilgan rañda (sahifa ŏzi keyin aniqlaydi)
    if (h === 'weddings') setTelegramSurfaceColor(readWeddingSurface());
    window.history.replaceState(window.history.state, '', PATHS[h] + window.location.search + window.location.hash);
  } catch { /* xotira yordamçi: xato bŏlsa ilova odatdagidek oçiladi */ }
}

/** Bŏlim mijozga mavjud emas (ŏchirilgan) — xotira şu bŏlimda bŏlsa Lokma Gŏga qaytariladi. */
export function forgetHome(name) {
  try { if (localStorage.getItem(KEY) === name) localStorage.setItem(KEY, 'go'); } catch { /* bloklangan */ }
}

/** Router içida: bŏlim boş sahifasi oçilganda eslab qoladi. */
export function HomeMemory() {
  const { pathname } = useLocation();
  useEffect(() => { rememberHome(pathname); }, [pathname]);
  return null;
}
