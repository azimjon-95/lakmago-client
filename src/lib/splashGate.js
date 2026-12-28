/*
 * ═══ SPLASH QACHON YOPILADI ═══
 *
 * Splash faqat ekrandagi sahifa MA'LUMOTI bilan tayyor bo'lgach yopiladi. Avval oldindan yuklash (prefetch) tugashi
 * kutilardi, lekin /districts javobi kelib tuman aniqlangach katalog so'rovlari bekor qilinib, noldan yuklanadi
 * (useDistrictEngine) — splash bekor bo'lgan so'rovlarni "tugadi" deb yopilar, mijoz skelet ko'rardi.
 *
 * Tayyor = sahifa kodi yuklangan + tuman metama'lumoti kelgan + auth tugagan (muvaffaqiyat YOKI xato — mehmon bloklanmaydi)
 * + ekrandagi birorta so'rov ma'lumotsiz yuklanayotgan emas. Bular QUIET_MS davomida uzluksiz saqlanishi kerak: tuman
 * almashganda so'rovlar bir lahza "tinch" ko'rinib, keyin qayta boshlanadi.
 */
export const MIN_MS = 2000;    // ma'lumot tez kelsa ham mijoz kuryerni ko'rib ulguradi (egasi qarori, 2026-12-29); KO'RINGAN paytdan sanaladi
export const MAX_MS = 8000;    // server javob bermasa ham ilova ochiladi (sahifada skeletlar bor)
export const QUIET_MS = 250;

// Katta ro'yxat, ekranda ko'rinmaydi (faqat reklama bosilganda taomni topish uchun) — splash uni kutmaydi
const NOT_VISIBLE = new Set(['dishes|all']);

/** Ekrandagi (kuzatilayotgan) so'rov ma'lumotsiz yuklanyaptimi. Oflayn ('paused') va xato — kutilmaydi. */
export function isBlocking(query) {
  return query.isActive()
    && query.state.data === undefined
    && query.state.fetchStatus === 'fetching'
    && !NOT_VISIBLE.has(query.queryKey.map(String).join('|'));
}

export function isContentReady({ pageMounted, districtReady, authStatus, queries }) {
  return Boolean(pageMounted && districtReady) && authStatus !== 'pending' && !queries.some(isBlocking);
}

/**
 * Kuryer mijozga qachondan beri ko'rinib turibdi (yoki null — hali chizilmagan).
 * posterAt — index.html posterni chizgan payt: odatda React'dan oldin, shuning uchun kod yuklanishiga ketgan vaqt 2 soniyaga KIRADI.
 * Telegram'da esa ready() chaqirilguncha (React ishga tushguncha) o'zining yuklash oynasi ustida turadi — undan oldingi vaqt hisoblanmaydi.
 */
export function visibleSince({ posterAt, mountedAt, inTelegram }) {
  if (!posterAt) return null;
  return inTelegram ? Math.max(posterAt, mountedAt) : posterAt;
}

/** Splash hozir yopilsinmi. readySince — uzluksiz tayyor bo'lgan payt (yoki null). Ma'lumot kelmasa MIN_MS dan keyin ham turadi. */
export function shouldLeave({ now, mountedAt, shownAt, readySince }) {
  if (now - mountedAt >= MAX_MS) return true;
  return shownAt !== null && now - shownAt >= MIN_MS && readySince !== null && now - readySince >= QUIET_MS;
}

/* Sahifa kodi (lazy) yuklanib chizilganini <PageMounted/> bildiradi — u App'dagi Suspense ICHIDA turadi. */
let pageMounted = false;
export const markPageMounted = () => { pageMounted = true; };
export const isPageMounted = () => pageMounted;
