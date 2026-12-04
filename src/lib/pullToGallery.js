/*
 * Restoran sahifasi: pastga tortib GALEREYANI ochish — SOF mantiq (React'siz, tests/pullToGallery.test.mjs).
 *
 * Qoida (egasi talabi):
 *   • tortilayotganda muqova asta cho'ziladi va tebranish beriladi (har TICK_STEP px da "tik", chegarada kuchliroq);
 *   • sal tortib qo'yib yuborilsa (chegaraga yetmasa) — YUMSHOQ ORQAGA qaytadi, hech narsa ochilmaydi;
 *   • chegaradan o'tkazib tortilsa — qo'yib yuborilganda galereya ochiladi;
 *   • harakat sakramaydi: START_SLOP gacha hech narsa, keyin rezina qarshilik (boshida deyarli 1:1, keyin qattiqlashadi).
 */
export const PULL_SLOP = 10;     // shuncha px yurmaguncha hech narsa (tasodifiy tegish, yo'nalishni aniqlash)
export const PULL_THRESHOLD = 70; // qarshilikdan keyingi masofa: shundan oshsa — galereya
export const PULL_MAX = 120;      // muqova eng ko'pi bilan shuncha cho'ziladi
export const PULL_TICK_STEP = 14; // har shuncha px da yengil "tik" tebranish

/** Barmoq masofasi → tortilgan masofa (rezina: asimptotik ravishda PULL_MAX ga yaqinlashadi) */
export function resistPull(distance) {
  const d = Math.max(0, Number(distance) || 0);
  return PULL_MAX * (1 - Math.exp(-d / (PULL_MAX * 0.9)));
}

/** Barmoqning umumiy siljishi (dy) → tortish holati */
export function pullFromDelta(dy) {
  const pull = resistPull((Number(dy) || 0) - PULL_SLOP);
  return { pull, progress: Math.min(1, pull / PULL_THRESHOLD), ready: pull >= PULL_THRESHOLD };
}

/** Nechanchi "tik" bosqichida turibmiz (o'zgarganda yengil tebranish beriladi) */
export const tickIndex = (pull) => Math.floor(Math.max(0, pull) / PULL_TICK_STEP);

/** Qo'yib yuborilganda: 'open' — galereya, 'back' — yumshoq orqaga */
export const releaseAction = (pull) => (pull >= PULL_THRESHOLD ? 'open' : 'back');

/**
 * Tortishni BOSHLASH mumkinmi: sahifa eng tepada, bitta barmoq, galereya bor va yopiq.
 * @param {{scrollY:number, touches:number, hasGallery:boolean, galleryOpen:boolean}} s
 */
export function canStartPull({ scrollY, touches, hasGallery, galleryOpen }) {
  return touches === 1 && (Number(scrollY) || 0) <= 1 && Boolean(hasGallery) && !galleryOpen;
}

/** Yo'nalishni qulflash: faqat aniq VERTIKAL (pastga) harakat tortish hisoblanadi, gorizontal surish (slayder) emas */
export function lockAxis(dx, dy) {
  if (Math.abs(dy) < PULL_SLOP && Math.abs(dx) < PULL_SLOP) return null;
  return Math.abs(dy) > Math.abs(dx) * 1.2 ? 'v' : 'x';
}
