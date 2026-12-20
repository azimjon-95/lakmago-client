import { useClockTick, serverNow } from './useOpenStatus';
import { closingCountdown } from '@/lib/workHours';

/**
 * Restoran yopilishiga 60 daqiqadan kam qolganda { ms, label: 'MM:SS' }, aks holda null.
 * - Vaqt serverNow() (server bilan tuzatilgan) bo'yicha; qiymat soatdan hisoblanadi, saqlanmaydi —
 *   sahifa yangilansa ham aynan to'g'ri joydan davom etadi.
 * - 60 daqiqadan ko'p qolganda faqat daqiqalik tik (arzon); taymer ko'ringanda — sekundlik tik.
 * - Yopilish daqiqasi kelganda restoran isOpenNow bo'yicha avtomatik yopiladi va null qaytadi.
 * @param {object} restaurant  openTime/closeTime/workingDays bor obyekt
 * @param {boolean} enabled    false bo'lsa (qo'lda yopilgan / server "yopiq" degan) hech qachon ko'rsatilmaydi
 */
export function useClosingCountdown(restaurant, enabled = true) {
  const cd = enabled ? closingCountdown(restaurant, serverNow()) : null;
  useClockTick(Boolean(cd));
  return cd;
}
