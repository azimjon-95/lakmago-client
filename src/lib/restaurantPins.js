/*
 * ═══════════════════════════════════════════════════════════
 * "BARÇA RESTORANLAR": PIN QILIÑAN RESTORANLAR (1, 2, 3-ŎRIN)
 * ═══════════════════════════════════════════════════════════
 *
 * Server /restaurants javobida faol pin qŏyilgan restoraña
 * `pin: { position: 1|2|3, endsAt }` qŏşadi (admin: Mijoz jalb qiliş →
 * Top joylar). Qolgan restoranlar mijozniñ tasodifiy (seed bilan aralaştirilgan)
 * tartibida qoladi — pinlar faqat ŏz ŏrniga chiqadi.
 *
 * Sof funksiyalar: bazasiz, tarmoqsiz, testlanadi.
 */

/**
 * Restoranniñ FAOL pini (yoki null). `endsAt` mijozda ham tekşiriladi:
 * ilova uzoq oçiq tursa yoki rŏyxat keşlañan bŏlsa, muddati tugagan pin
 * server yañilanişini kutmasdan ŏzi yŏqoladi.
 */
export function activePin(r, now = Date.now()) {
  const p = r?.pin;
  if (!p || ![1, 2, 3].includes(p.position)) return null;
  const end = p.endsAt ? new Date(p.endsAt).getTime() : NaN;
  if (Number.isFinite(end) && end <= now) return null;
  return p;
}

/**
 * Pin qŏyilganlarni ŎZ ŎRNIGA qŏyadi: pin 1 → 1-ŏrin (indeks 0), 2 → 2-ŏrin,
 * 3 → 3-ŏrin; qolgan ŏrinlar `shuffled` dagi (allaqachon aralaştirilgan)
 * pinsiz restoranlar bilan, ŏz tartibida tŏladi.
 *
 *  • 1-ŏrin bŏş, 2-ŏrinda pin bŏlsa — pin baribir 2-ŏrinda (1-ŏrinda tasodifiy).
 *  • Rŏyxat pindan qisqa bŏlsa (masalan, kategoriya filtri) — pin oxirgi bŏş joyga.
 *  • Pinli restoran filtrga tuşmagan bŏlsa (rŏyxatda yŏq) — heç narsa qŏshilmaydi.
 *  • Pin yŏq bŏlsa — kiriş massivi AYNAN ŏşa tartibda (yangi massiv, mazmun bir xil).
 */
export function placePinned(shuffled, now = Date.now()) {
  const list = Array.isArray(shuffled) ? shuffled : [];
  const pinned = new Map();                 // position → restoran (har ŏrinda bittadan)
  for (const r of list) {
    const p = activePin(r, now);
    if (p && !pinned.has(p.position)) pinned.set(p.position, r);
  }
  if (!pinned.size) return [...list];

  const placed = new Set(pinned.values());
  const rest = list.filter((r) => !placed.has(r));
  const out = [];
  const total = list.length;
  for (let i = 0; i < total; i++) {
    const pin = pinned.get(i + 1);
    out.push(pin || rest.shift());
  }
  // Rŏyxat pin ŏrnidan qisqa bŏlsa (nadir) — joylaşmay qolganlari oxiriga
  for (const [pos, r] of pinned) if (pos > total && !out.includes(r)) out.push(r);
  return out.filter(Boolean);
}
