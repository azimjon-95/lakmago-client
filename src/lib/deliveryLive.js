import { useSyncExternalStore } from 'react';
import { queryClient } from './queryClient';
import { getSocket } from './socket';

/*
 * JONLI YETKAZISH NARXI (2026-12-19). Server `delivery:changed` yuboradi: kuryer smenaga chiqdi/tugatdi, kuryer biriktirildi yoki
 * restoran o'z narxini o'zgartirdi. Payload'da narx YO'Q — biz ro'yxat/restoran so'rovlarini FONDA qayta olamiz (eski ma'lumot
 * ekranda turadi, spinner yo'q, almashganda silliq) va savat narxni `useDeliveryTick()` orqali jimgina qayta so'raydi.
 * Ilova fondan qaytganda ham bir marta yangilanadi (soket uzilgan bo'lishi mumkin).
 */
let tick = 0;
const subs = new Set();
let timer = null;
let started = false;

function bump() {
  tick += 1;
  subs.forEach((f) => f());
}

function refresh() {
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    queryClient.invalidateQueries({ queryKey: ['restaurants'], refetchType: 'active' });
    queryClient.invalidateQueries({ queryKey: ['restaurant'], refetchType: 'active' });
    bump();
  }, 250);
}

/** Hozir qayta yuklash (buyurtma 409 «narx o'zgardi» qaytarganda) */
export function refreshDeliveryNow() { refresh(); }

export function startDeliveryLive() {
  if (started || typeof window === 'undefined') return;
  started = true;
  try { getSocket().on('delivery:changed', refresh); } catch { /* soket yo'q — fondan qaytganda yangilanadi */ }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh(); });
}

/** Har jonli o'zgarishda +1 bo'ladi — savat shu qiymatga qarab narxni jimgina qayta so'raydi. */
export function useDeliveryTick() {
  return useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, () => tick, () => 0);
}
