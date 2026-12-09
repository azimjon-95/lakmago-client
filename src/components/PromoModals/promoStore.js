import { create } from 'zustand';
import { api } from '@/api';
import { isNativeApp, storeUrlFor } from '@/lib/clientInfo';
import { shouldShow } from './promoSeen';
import { useDistrict, useDistrictMeta } from '@/store/district';
import { DISTRICT_SELECTOR_ENABLED } from '@/lib/districtFlags';
import { activeCatalogDistrict } from '@/lib/catalogDistrict';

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
  loadedDistrict: null,      // ro'yxat qaysi hudud bilan olingan (null — hududsiz)
  reloadAfterClose: false,   // hudud modal ochiq paytida o'zgardi — yopilgach qayta olinadi
  setList: (list) => set({ list }),
  openModal: () => set({ modalOpen: true, modalShown: true }),
  closeModal: () => set((s) => ({ modalOpen: false, lastCloseAt: Date.now(), ...(s.reloadAfterClose ? { list: null, reloadAfterClose: false } : {}) })),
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

/*
 * ═══ HUDUD (TUMAN) ═══
 * Server hududli oynani faqat o'sha hududdagi mijozga beradi (so'rovga ?district= — lib/catalogDistrict.js).
 * Ilova ochilishida hudud hali aniqlanayotgan bo'lishi mumkin (/districts javobi, GPS) — ko'pi bilan DISTRICT_WAIT_MS
 * kutamiz; ulgurmasa hududsiz so'raymiz (hududli oyna chiqmaydi, umumiylari chiqadi) va hudud aniqlangach qayta olamiz.
 */
export const DISTRICT_WAIT_MS = 4000;

/** Hudud aniq bo'ldimi (kutish shart emasmi) — sof, test uchun. */
export function districtSettled({ enabled, metaReady, meta, activeId, resolving }) {
  if (!enabled) return true;
  if (!metaReady) return false;
  if (!meta?.catalogFilterEnabled) return true;     // server hudud filtrini yoqmagan — hududsiz
  if (activeId) return true;
  return !resolving;                                 // GPS tekshirilmoqda — natijani kutamiz
}

const settledNow = () => districtSettled({
  enabled: DISTRICT_SELECTOR_ENABLED,
  metaReady: useDistrictMeta.getState().ready,
  meta: useDistrictMeta.getState().meta,
  activeId: useDistrict.getState().activeDistrictId,
  resolving: useDistrict.getState().isResolving,
});

export function waitForDistrict(ms = DISTRICT_WAIT_MS) {
  if (settledNow()) return Promise.resolve();
  return new Promise((resolve) => {
    let un1 = () => {}; let un2 = () => {};
    const done = () => { clearTimeout(timer); un1(); un2(); resolve(); };
    const check = () => { if (settledNow()) done(); };
    const timer = setTimeout(done, ms);
    un1 = useDistrict.subscribe(check);
    un2 = useDistrictMeta.subscribe(check);
  });
}

/**
 * Hudud o'zgarsa (mijoz Popdan Chustga o'tdi yoki hudud kech aniqlandi) — ro'yxat qayta olinadi.
 * Modal ochiq bo'lsa — yopilgandan keyin. Shu sessiyada modal allaqachon ko'rsatilgan bo'lsa, boshqasi darhol chiqmaydi
 * (modalShown saqlanadi) — faqat ro'yxat va suzuvchi/ichki bannerlar yangilanadi.
 * @returns obunani bekor qilish funksiyasi
 */
export function watchPromoDistrict() {
  const onChange = () => {
    const st = usePromoStore.getState();
    if (!st.list || loading) return;
    const d = activeCatalogDistrict();
    if (d === st.loadedDistrict) return;
    if (st.modalOpen) usePromoStore.setState({ reloadAfterClose: true });
    else usePromoStore.setState({ list: null });
  };
  const un1 = useDistrict.subscribe(onChange);
  const un2 = useDistrictMeta.subscribe(onChange);
  return () => { un1(); un2(); };
}

let loading = null;
/** Faol reklamalarni bir sessiyada bir marta oladi (parallel chaqiruvlar bitta so'rovga birlashadi) */
export function loadPromos({ label = '' } = {}) {
  const cur = get_list();
  if (cur) return Promise.resolve(cur);
  if (!loading) {
    loading = (async () => {
      try {
        await waitForDistrict();
        const district = activeCatalogDistrict();
        const raw = (await api.getPromoModals()) || [];
        const ok = raw.filter((p) => (p.frequency === 'custom' ? true : shouldShow(p)));
        const list = await resolveInstallPromos(ok, { label });
        usePromoStore.setState({ list, loadedDistrict: district });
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
