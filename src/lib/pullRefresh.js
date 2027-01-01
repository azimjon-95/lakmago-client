/* Pastga tortib yangilash — sof mantiq (DOM'siz, tests/pullRefresh.test.mjs) */
export const START_SLOP = 12;   // shu masofagacha hech narsa bo'lmaydi (tasodifiy tegish)
export const GUARD_SLOP = 4;    // shundan keyin brauzerning o'z bounce/scroll'i to'xtatiladi — sahifa umuman siljimasin
export const THRESHOLD = 64;    // yangilash uchun kerakli (qarshilikdan keyingi) masofa
const MAX_PULL = 110;

/** Rezina qarshilik: boshida deyarli 1:1, keyin MAX_PULL ga yaqinlashadi */
export const resist = (distance) => (distance <= 0 ? 0 : MAX_PULL * (1 - Math.exp(-distance / (MAX_PULL * 0.9))));

/** Tortish yo'nalishi: 'v' — pastga, 'x' — boshqa (karusel, yuqoriga scroll), null — hali noma'lum */
export function pullAxis(dx, dy, slop = START_SLOP) {
  if (Math.abs(dy) < slop && Math.abs(dx) < slop) return null;
  return dy > 0 && dy > Math.abs(dx) * 1.2 ? 'v' : 'x';
}

/** Yumshoq tebranish pog'onalari: 0 → 1 → 2 → 3 (3 — «qo'yib yuboring») */
export const hapticStep = (progress) => (progress >= 1 ? 3 : progress >= 0.7 ? 2 : progress >= 0.35 ? 1 : 0);

/**
 * So'rovni ishga tushiradi: internet yo'q yoki vaqt tugasa — xato (react-query oflaynda so'rovni TO'XTATIB turadi,
 * ya'ni va'da hech qachon tugamas edi). Juda tez javobda ham animatsiya ko'rinib ulgurishi uchun minMs kutiladi.
 */
export async function runRefresh(fn, { timeoutMs = 20000, minMs = 900, online = () => globalThis.navigator?.onLine !== false } = {}) {
  let timer;
  const wait = new Promise((r) => { setTimeout(r, minMs); });
  try {
    if (!online()) throw new Error('offline');
    await Promise.race([
      Promise.resolve().then(() => fn?.()),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), timeoutMs); }),
    ]);
    await wait;
    return true;
  } catch {
    await wait;
    return false;
  } finally { clearTimeout(timer); }
}
