import { CONCEPTS, ROW_TOP, SLOTS, SOFT_BG, TAILS } from '@/data/storeCatMosaic';

/*
 * Kartochkalar → aniq kompozitsiya (sof funksiya, DOM o'lchanmaydi → CLS yo'q).
 *  • ≥12 kartochka: namunadagi kategoriyalar O'Z joyida; do'konda yo'q kategoriya o'rniga navbatdagi oddiy kategoriya tushadi;
 *  • 12 dan kam: namuna tartibida ketma-ket, to'lmagan oxirgi qator TAILS bilan yopiladi;
 *  • 12 dan ko'p: kompozitsiya qayta takrorlanadi.
 * Natija: [{ key, h, cols, rows, items: [{ card, index, slot, concept, bg, col, row, text }] }]
 */
const CONCEPT_OF = new Map(CONCEPTS.flatMap((c) => c.keys.map((k) => [k, c])));
export const conceptOf = (card) => CONCEPT_OF.get(card?.id) || null;

/** Matn o'lchami: eng uzun so'z sig'adi va ko'pi bilan 2 qator (harf eni taxminiy: lotin 0.56em, kirill 0.7em) */
export function fitLabel(label, width, base) {
  const words = String(label || '').split(/\s+/).filter(Boolean);
  const em = /[А-Яа-яЎўҚқҒғҲҳЁё]/.test(label) ? 0.7 : 0.56;
  const longest = words.reduce((m, w) => Math.max(m, w.length), 1);
  let fs = Math.min(base, width / (longest * em));
  const countLines = () => {
    const max = Math.floor(width / (fs * em));
    let lines = 1; let cur = 0;
    words.forEach((w) => { const next = cur ? cur + 1 + w.length : w.length; if (cur && next > max) { lines += 1; cur = w.length; } else cur = next; });
    return lines;
  };
  while (countLines() > 2 && fs > 18) fs -= 1;
  return { fs: Math.round(Math.max(fs, 16) * 10) / 10, lines: Math.min(countLines(), 2) };
}

/** Namuna rasmini olmaydigan kartochkalar (bitta rasm ikki kategoriyada takrorlanmasin) */
const rest0 = (cards, byConcept) => { const own = new Set(byConcept.values()); return cards.filter((c) => !own.has(c)); };

function orderCards(cards) {
  const byConcept = new Map(); const rest = [];
  cards.forEach((card) => {
    const c = conceptOf(card);
    // Bir joyga bir nechta kalit da'vogar bo'lsa — keys tartibida birinchisi
    const prev = c && byConcept.get(c.id);
    if (c && !prev) byConcept.set(c.id, card);
    else if (c && c.keys.indexOf(card.id) < c.keys.indexOf(prev.id)) { rest.push(prev); byConcept.set(c.id, card); } else rest.push(card);
  });
  const ordered = cards.length >= SLOTS.length
    ? [...SLOTS.map((s) => byConcept.get(s.home) || rest.shift()), ...rest]
    : [...CONCEPTS.map((c) => byConcept.get(c.id)).filter(Boolean), ...rest];
  return { ordered, plain: new Set(rest0(cards, byConcept)) };
}

/** n ta kartochka uchun slotlar (n ≤ 12): to'liq qatorlar + oxirgi qator to'ldiruvchisi */
function slotsFor(n) {
  const out = [];
  for (let r = 0; r < ROW_TOP.length && out.length < n; r += 1) {
    const row = SLOTS.filter((s) => s.row === r);
    const left = n - out.length;
    if (left >= row.length) out.push(...row);
    else out.push(...TAILS[left].map((s) => ({ ...s, y: s.y + ROW_TOP[r] })));
  }
  return out;
}

const uniq = (list) => [...new Set(list)].sort((a, b) => a - b);
const tracks = (edges) => edges.slice(1).map((e, i) => `minmax(0,${e - edges[i]}fr)`).join(' ');

export function layoutStoreMosaic(cards) {
  const { ordered, plain } = orderCards(cards || []);
  const blocks = [];
  for (let at = 0; at < ordered.length; at += SLOTS.length) {
    const part = ordered.slice(at, at + SLOTS.length);
    const slots = slotsFor(part.length);
    const top = Math.min(...slots.map((s) => s.y));
    const bottom = Math.max(...slots.map((s) => s.y + s.h));
    const xs = uniq([0, 853, ...slots.flatMap((s) => [s.x, s.x + s.w])]);
    const ys = uniq(slots.flatMap((s) => [s.y, s.y + s.h]));
    blocks.push({
      key: at, h: bottom - top, cols: tracks(xs), rows: tracks(ys),
      items: part.map((card, i) => {
        const slot = slots[i]; const concept = plain.has(card) ? null : conceptOf(card); const index = at + i;
        return {
          card, index, slot, concept, atHome: Boolean(concept && concept.id === slot.home),
          bg: concept?.bg || SOFT_BG[index % SOFT_BG.length], dark: Boolean(concept?.dark),
          col: `${xs.indexOf(slot.x) + 1} / ${xs.indexOf(slot.x + slot.w) + 1}`,
          row: `${ys.indexOf(slot.y) + 1} / ${ys.indexOf(slot.y + slot.h) + 1}`,
          text: fitLabel(card.label, slot.text.w, slot.text.fs),
        };
      }),
    });
  }
  return blocks;
}
