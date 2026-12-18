/** Kuryer restoran → mijoz yo'lining qancha qismini bosib o'tdi (0..1). To'g'ri chiziq bo'yicha — taxmin, ko'rsatish uchun. */
const km = (a, b) => {
  const R = 6371; const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat); const dLng = rad(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
};
const ok = (p) => p && Number.isFinite(p.lat) && Number.isFinite(p.lng);

export function courierProgress(restaurant, customer, courier) {
  if (!ok(restaurant) || !ok(customer) || !ok(courier)) return null;
  const whole = km(restaurant, customer);
  if (whole <= 0.05) return 1;
  return Math.max(0, Math.min(1, Math.round((1 - km(courier, customer) / whole) * 100) / 100));
}
