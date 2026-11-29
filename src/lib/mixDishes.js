import { isDishOpen } from '@/hooks/useOpenStatus';

/*
 * ═══════════════════════════════════════════════════════════
 * TAOMLARNI RESTORANLAR BŎYIÇA ARALAŞTIRIŞ
 * ═══════════════════════════════════════════════════════════
 *
 * Server taomlarni yaratilgan vaqti bŏyiça beradi. Restoran
 * menyusini bir martada import qilgan bŏlsa, uniñ 60 ta taomi
 * ketma-ket keladi — bitta sahifa deyarli butunlay bitta restoran.
 * Faqat sahifa IÇIDA aralaştiriş buni tuzatmaydi: qatorda baribir
 * 20-30 ta bir xil restoran taomi ketma-ket chiqardi.
 *
 * YEÇIM — KUTIŞ HAVZASI (pool) + TEKIS TAQSIMLAŞ:
 * Kelgan taomlar havzaga tushadi. Qatorga restoranlar mutanosib
 * aralaşgan qism çiqariladi (bitta restoran ketma-ket 2 tadan
 * oşmaydi). Katta restoranniñ ortiqçasi havzada KUTADI va
 * keyiñi sahifadagi boşqa restoranlar bilan aralashadi. Ma'lumot tugaganda
 * (final) havza tŏliq bŏşatiladi — heç bir taom yŏqolmaydi.
 *
 * OÇIQ restoranlar taomlari oldin, YOPIQLARI — tasmaniñ eñ
 * oxirida (bosh sahifadagi eski qator qoidasi bilan bir xil).
 *
 * Aralaştiriş uruğli (seed) — sessiya davomida barqaror.
 * Boş sahifadagi pickMixed'dan mustaqil: eski kodga tegilmaydi.
 */

/** Uruğli tasodifiy son generatori (mulberry32). */
function rng(seed) {
  let a = Math.floor((Number(seed) || 0.5) * 2 ** 31) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, seed) {
  const out = [...list];
  const rand = rng(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const restKey = (d) => String(d.restaurantId || d.restaurant?._id || d.restaurant?.id || '');

/**
 * Havzadan qatorga çiqadigan qismni tanlaydi.
 *
 * KAFOLATLAÑAN ARALAŞTIRIŞ (ochkŏz algoritm): har qadamda EÑ
 * KŎP taomi qolgan restoran tanlanadi, lekin u oxirgi IKKI kartani
 * bergan bŏlsa — navbat boşqasiga ŏtadi. Natija:
 *   • bitta restoran ketma-ket 2 tadan HEÇ QAÇON oşmaydi;
 *   • katta menyuli restoran imkon qadar erta va tekis tarqaladi —
 *     oxirida bir tŏda bŏlib qolmaydi;
 *   • teñ sonlilar ŏzaro A, B, C, A, B, C... navbatlashadi.
 * Qat'iy navbat (har raundda 1 tadan) buni qila olmasdi: 30% uluşli
 * restoran 1/7 uluş olib, ortiqçasi oxirida tŏda bŏlib chiqardi.
 *
 * Faqat bitta restoran qolsa va davomi kutilayotgan bŏlsa (final
 * emas) — qolgani havzada KUTADI va keyiñi sahifa bilan aralashadi.
 *
 * `tail` — oldiñi tŏplamniñ oxirgi 2 kartasiniñ restorani:
 * çeklov tŏplamlar ÇEGARASIDA ham ishlaydi.
 *
 * @param {Array} pool
 * @param {number} seed
 * @param {boolean} final — ma'lumot tugadi: hammasini çiqar
 * @param {string[]} [tail]
 * @returns {{ out: Array, rest: Array, tail: string[] }}
 */
export function takeBalanced(pool, seed, final, tail = []) {
  const byRest = new Map();
  for (const d of pool) {
    const k = restKey(d);
    if (!byRest.has(k)) byRest.set(k, []);
    byRest.get(k).push(d);
  }
  const queues = shuffle([...byRest.entries()], seed + 0.37)
    .map(([key, items], i) => ({ key, items: shuffle(items, seed + (i + 1) * 0.013) }));

  const out = [];
  let t = tail.slice(-2);
  for (;;) {
    const live = queues.filter((q) => q.items.length);
    if (!live.length) break;
    const blocked = t.length === 2 && t[0] === t[1] ? t[1] : null;
    const cand = live.filter((q) => q.key !== blocked);
    let pick;
    if (cand.length) {
      pick = cand.reduce((best, q) => (q.items.length > best.items.length ? q : best));
    } else if (final) {
      pick = live[0]; // boşqa heç narsa qolmadi — majburan
    } else {
      break; // kutadi — keyiñi sahifa bilan aralaşadi
    }
    out.push(pick.items.shift());
    t = [...t, pick.key].slice(-2);
  }
  return { out, rest: queues.flatMap((q) => q.items), tail: t };
}

/** Rŏyxat oxirgi 2 kartasiniñ restorani (tŏplamlar çegarasi uçun). */
export function tailOf(list) {
  return list.slice(-2).map(restKey);
}

/** Bitta rŏyxatni tŏliq, aralaştirib qaytaradi. */
export function interleaveByRestaurant(list, seed) {
  return takeBalanced(list, seed, true).out;
}

/**
 * Havzaga yañi taomlarni qŏşib, qatorga çiqadigan qismini qaytaradi.
 * `pool` — { open: [], closed: [], tail: [] }, joyida yangilanadi.
 */
export function drainPool(pool, fresh, seed, final) {
  for (const d of fresh) (isDishOpen(d) ? pool.open : pool.closed).push(d);

  const open = takeBalanced(pool.open, seed, final, pool.tail);
  pool.open = open.rest;
  pool.tail = open.tail;
  let out = open.out;

  // Yopiqlar — faqat oxirida, ochiqlarning hammasi chiqqandan keyin
  if (final && pool.closed.length) {
    const closed = takeBalanced(pool.closed, seed + 0.5, true, pool.tail);
    out = out.concat(closed.out);
    pool.closed = [];
    pool.tail = closed.tail;
  }
  return out;
}
