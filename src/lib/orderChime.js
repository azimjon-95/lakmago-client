/**
 * «Kuryer yo'lga chiqdi» ovozi (public/sounds/courier.wav — o'zimiz yasagan qisqa kuy; native bildirishnomada ham shu fayl).
 * Brauzer ovozni faqat foydalanuvchi sahifa bilan ishlagandan keyin chaladi — bo'lmasa jim (xato chiqarmaydi). Tebranish — qo'llasa.
 */
let audio = null;
export function playOrderChime() {
  try {
    if (!audio) { audio = new Audio('/sounds/courier.wav'); audio.preload = 'auto'; audio.volume = 0.9; }
    audio.currentTime = 0;
    const p = audio.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch { /* */ }
  try { navigator.vibrate?.([60, 40, 60]); } catch { /* */ }
}
