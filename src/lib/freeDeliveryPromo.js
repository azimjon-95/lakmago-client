import { deliveryTerms } from '@/lib/deliveryInfo';

/*
 * "Bepul yetkazişgaça ..." paneli (Savatga ŏtiş tugmasi tepasida) uçun hisob.
 *
 * AVVAL panel hamma restoran uçun QATTIQ KODLAÑAN 100 000 sŏmga qarab işlardi: çegarasi
 * yŏq restoranda ham "Bepul yetkaziş qŏlga kiritildi!" chiqardi. Endi har restoranniñ ŎZ
 * çegarasi (admin: "Bepul yetkaziş çegarasi") işlatiladi:
 *   • 0 / belgilanmagan  → panel umuman KŎRINMAYDI (null) — standart holat;
 *   • çegara bor        → şu summaga qarab: qança qoldi yoki "qŏlga kiritildi".
 *
 * Qoida savat sahifasi/serverdagi bilan bir xil (lib/deliveryInfo.js deliveryTerms):
 *   • yetkaziş ŏçirilgan restoranda çegara yŏq;
 *   • oddiy narxda çegara faqat yetkaziş PULLIK bŏlsa mantiqli (bepul bŏlsa — yŏq);
 *   • kilometrli rejimda çegara har doim amal qiladi.
 *
 * Bir neçta restoran: faqat çegarasi bor restoranlar hisobga olinadi; hali yetmaganlari
 * orasidan EÑ YAQINI kŏrsatiladi (savatdagi gapToFree bilan bir xil); hammasi yetgan bŏlsa —
 * "qŏlga kiritildi".
 *
 * @param groups  restaurantGroups(): [{ restaurant, subtotal, items }]
 * @param fresh   { [restaurantId]: jonli restoran } — savatdagi nusxadan USTUN (u eskirgan bŏlişi mumkin)
 * @returns {null | { reached: boolean, remaining: number, progress: number, name: string|null }}
 */
export function freeDeliveryPromo(groups, fresh = {}) {
  const list = [];
  for (const g of groups || []) {
    const live = fresh[g.restaurant?.id];
    const rest = live ? { ...g.restaurant, ...live } : g.restaurant;
    const threshold = Number(deliveryTerms(rest).threshold) || 0;
    if (threshold <= 0) continue;
    const sub = g.subtotal ?? (g.items || []).reduce((s, it) => s + it.unitPrice * it.quantity, 0);
    list.push({ name: rest?.name || null, sub, threshold });
  }
  if (list.length === 0) return null;

  const open = list.filter((c) => c.sub < c.threshold);
  if (open.length === 0) return { reached: true, remaining: 0, progress: 100, name: null };

  const nearest = open.reduce((a, b) => (b.threshold - b.sub < a.threshold - a.sub ? b : a));
  return {
    reached: false,
    remaining: nearest.threshold - nearest.sub,
    progress: Math.max(0, Math.min(100, (nearest.sub / nearest.threshold) * 100)),
    // Bir neçta restoran bŏlsa qaysi biriga tegişli ekani aytiladi
    name: list.length > 1 ? nearest.name : null,
  };
}
