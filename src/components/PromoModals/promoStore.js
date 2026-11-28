import { create } from 'zustand';
import { api } from '@/api';
import { isNativeApp, storeUrlFor } from '@/lib/clientInfo';
import { shouldShow } from './promoSeen';

/*
 * Reklama holati (bitta sessiya uchun, xotirada):
 *   list          — serverdan kelgan, shu mijozga mos faol reklamalar (null — hali yuklanmagan)
 *   modalOpen     — hozir modal ochiq (bir vaqtda faqat bitta)
 *   modalShown    — bu sessiyada modal allaqachon ko'rsatilgan → boshqasi "darhol" chiqmaydi
 *   lastCloseAt   — oxirgi modal yopilgan vaqt (suzuvchi banner undan keyin biroz kutadi)
 *   hidden        — bu sessiyada yopilgan/ko'rsatilgan reklamalar
 *   counted       — "ko'rildi" yozilgan reklamalar (bir sessiyada bir marta sanaladi)
 */
export const MODAL_FORMATS = ['center', 'sheet', 'fullscreen'];
export const formatOf = (p) => (['center', 'sheet', 'fullscreen', 'floating', 'inline'].includes(p?.format) ? p.format : 'center');

export const usePromoStore = create((set, get) => ({
  list: null,
  modalOpen: false,
  modalShown: false,
  lastCloseAt: 0,
  hidden: {},
  counted: {},
  setList: (list) => set({ list }),
  openModal: () => set({ modalOpen: true, modalShown: true }),
  closeModal: () => set({ modalOpen: false, lastCloseAt: Date.now() }),
  hide: (id) => set((s) => ({ hidden: { ...s.hidden, [id]: true } })),
  count: (id) => set((s) => ({ counted: { ...s.counted, [id]: true } })),
}));

/** "Ilovani yuklab olish" havolasi (qurilmaga mos do'kon); ilova ichida bunday reklama ko'rsatilmaydi */
export async function resolveInstallPromos(list, { native = isNativeApp(), getConfig = () => api.getAppConfig(), label = '' } = {}) {
  const needsStore = list.some((p) => p.cta === 'install_app');
  if (!needsStore) return list;
  if (native) return list.filter((p) => p.cta !== 'install_app');
  const cfg = await getConfig().catch(() => null);
  const url = storeUrlFor(cfg);
  return list
    .filter((p) => p.cta !== 'install_app' || url)
    .map((p) => (p.cta === 'install_app' ? { ...p, link: url, actionLabel: label } : p));
}

let loading = null;
/** Faol reklamalarni bir sessiyada bir marta oladi (parallel chaqiruvlar bitta so'rovga birlashadi) */
export function loadPromos({ label = '' } = {}) {
  const cur = get_list();
  if (cur) return Promise.resolve(cur);
  if (!loading) {
    loading = (async () => {
      try {
        const raw = (await api.getPromoModals()) || [];
        const ok = raw.filter((p) => (p.frequency === 'custom' ? true : shouldShow(p)));
        const list = await resolveInstallPromos(ok, { label });
        usePromoStore.getState().setList(list);
        return list;
      } catch {
        usePromoStore.getState().setList([]); // tarmoq xatosi — reklama yo'q, ilova ishlayveradi
        return [];
      } finally { loading = null; }
    })();
  }
  return loading;
}
const get_list = () => usePromoStore.getState().list;

export function preloadImage(url, ms = 2500) {
  return new Promise((ok) => {
    if (!url) return ok();
    const i = new Image();
    i.onload = ok; i.onerror = ok;
    i.src = url;
    setTimeout(ok, ms);
  });
}
