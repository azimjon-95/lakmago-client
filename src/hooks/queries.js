import { useQuery, useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { api } from '@/api';
import { isStoreRestaurant } from '@/lib/storeKind';

// Har query TanStack signal'ini API'ga uzatadi — eski sŏrovlar bekor qilinadi (AbortController).

export const useBannersQuery = () =>
  useQuery({
    queryKey: ['banners'],
    queryFn: ({ signal }) => api.getBanners({ signal }),
    staleTime: 10 * 60_000, // bannerlar kam ŏzgaradi
  });

// Restoran/taom reklamalari — admin tasdiqlagan, tez-tez ŏzgarişi
// mumkin (yangi tasdiqlanadi/muddati tugaydi), şuniñ uçun
// bannerlarga qaraganda qisqaroq staleTime.
export const useBannerAds = () =>
  useQuery({
    queryKey: ['ads', 'banner'],
    queryFn: ({ signal }) => api.getBannerAds({ signal }),
    staleTime: 2 * 60_000,
  });

export const useRestaurants = () =>
  useQuery({
    queryKey: ['restaurants'],
    queryFn: ({ signal }) => api.getRestaurants({ signal }),
  });

/*
 * preview — rŏyxat kartasidagi restoran (nomi, rasmi, iş vaqti, yetkazish...). Server javobi
 * kelgunça sahifa şu bilan DARHOL çiziladi (spinner yŏq) va menyu sŏrovi kutmasdan
 * boshlanadi. Keşga YOZILMAYDI (placeholder) — tŏliq javob kelgaç almashadi.
 */
export const useRestaurant = (id, preview = null) =>
  useQuery({
    queryKey: ['restaurant', id],
    queryFn: ({ signal }) => api.getRestaurant(id, { signal }),
    enabled: !!id,
    placeholderData: preview && String(preview.id || preview._id) === String(id) ? preview : undefined,
  });

export const useDishes = (restaurantId) =>
  useQuery({
    queryKey: ['dishes', restaurantId],
    queryFn: ({ signal }) => api.getDishes(restaurantId, { signal }),
    enabled: !!restaurantId,
  });

/**
 * Restoranniñ ŏz narxidagi menyu (yetkazish ustamasi va mijoz
 * xizmat haqisiz). Bron oldindan buyurtmasi şuni işlatadi —
 * mehmon zalda ŏtirib yeydi, kuryer kerak emas.
 *
 * DineInConfig (QR/Kiosk zal buyurtmasi)ga boğliq emas — bron
 * har doim işlaşi kerak, restoran QR/Kiosk funksiyasini
 * yoqmagan bŏlsa ham.
 */
export const usePreOrderMenu = (restaurantId) =>
  useQuery({
    queryKey: ['preorder-menu', restaurantId],
    queryFn: ({ signal }) => api.getReservationMenu(restaurantId, { signal }),
    enabled: !!restaurantId,
  });

export const useTrendingDishes = () =>
  useQuery({
    queryKey: ['dishes', 'trending'],
    queryFn: ({ signal }) => api.getTrendingDishes({ signal }),
  });

export const useDiscountedDishes = () =>
  useQuery({
    queryKey: ['dishes', 'discounted'],
    queryFn: ({ signal }) => api.getDiscountedDishes({ signal }),
  });

/*
 * ═══ BOŞ SAHIFA QATORLARI — SERVER FILTRLI TASMA ═══
 *
 * «Super Çegirmalar» va «Tavsiya qilamiz» qatorlari endi
 * /dishes/all?discounted=&category= dan tŏğridan-tŏğri
 * olinadi — «Barçasi» sahifasi bilan AYNAN bir manba.
 *
 * AVVALGI MUAMMO: boş sahifa eñ yañi 50 ta taomni olib,
 * kategoriyani mijozda filtrlardi. Tanlañan kategoriyadagi
 * taomlar ŏşa 50 talikka tuşmasa (yoki restoran yopiq
 * bŏlsa) qatorlar butunlay yŏqolardi — «Barçasi» sahifasida
 * esa ŏşa taomlar bemalol kŏrinardi.
 *
 * Kalit kategoriya bŏyiça — har kategoriya alohida keşlanadi,
 * qaytib tanlañanda darhol chiqadi.
 */
export const HOME_FEED_LIMIT = 50;

/*
 * Sessiya uruği (butun son). Server adolatli tartibni şu bilan
 * aralaştiradi: oyna fokusidagi qayta sŏrov (React Query) BIR XIL
 * tartibni oladi — aks holda mijoz ilovaga qaytgan zahoti ikkala
 * qator ham butunlay boşqaça bŏlib qolardi. Har yañi sessiyada —
 * yañi tartib. Splash va boş sahifa bir xil uruğni işlatadi
 * (oldindan yuklañan keş qayta işlatiladi).
 */
let feedSeedCache = null;
function feedSeed() {
  if (feedSeedCache !== null) return feedSeedCache;
  const KEY = 'lokma_feed_seed';
  try {
    let v = Number(sessionStorage.getItem(KEY));
    if (!Number.isInteger(v) || v < 0) {
      v = Math.floor(Math.random() * 2 ** 31);
      sessionStorage.setItem(KEY, String(v));
    }
    feedSeedCache = v;
  } catch {
    feedSeedCache = Math.floor(Math.random() * 2 ** 31); // storage bloklangan
  }
  return feedSeedCache;
}

/*
 * Boş sahifa tasmasi. `fair` — restoranlar navbatma-navbat (server,
 * controllers/catalog.js). Tŏliq javob qaytariladi: «Tavsiya qilamiz»
 * davomi server nextCursor'i bilan yuklanadi.
 * Qaytaradi: { items, nextCursor, hasMore }
 */
export const dishFeedQuery = ({ discounted, category = 'all', limit = HOME_FEED_LIMIT, fair = true }) => ({
  queryKey: ['dishes', 'feed', discounted ? 'discount' : 'regular', category, limit, fair ? 'fair' : 'chrono'],
  queryFn: async ({ signal }) => {
    const res = await api.getDishesFeed({ discounted, category, limit, fair, seed: feedSeed(), signal });
    return {
      items: Array.isArray(res?.items) ? res.items : [],
      nextCursor: typeof res?.nextCursor === 'string' ? res.nextCursor : null,
      hasMore: Boolean(res?.hasMore),
    };
  },
  staleTime: 2 * 60_000,
});

export const useDishFeed = (params) => useQuery(dishFeedQuery(params));

export const useAllDishes = () =>
  useQuery({
    queryKey: ['dishes', 'all'],
    queryFn: ({ signal }) => api.getAllDishes({ signal }),
  });

/*
 * Katta dŏkon menyusi (2000+ mahsulot): bŏlimlar rŏyxati alohida yeñil sŏrov, har bŏlim ŏz sahifalari bilan
 * (useInfiniteQuery, kursor). Hammasi bir yŏla YUKLANMAYDI — bŏlim ekraña yaqinlaşganda va karuselniñ oxiriga
 * borilganda keyiñi sahifa olinadi.
 */
export const STORE_MENU_PAGE = 24;
// Indeks bilan birga keladigan bŏlimlar soni (ekranga birinçi tuşadiganlari)
export const STORE_MENU_PREVIEW = 3;

/*
 * Indeks + birinçi bŏlimlar BITTA sŏrovda (server ?preview). Kelgan sahifalar ŏşa
 * bŏlimlarniñ infinite-query keşiga 1-sahifa sifatida yoziladi — bŏlim ekraña
 * çiqqanda alohida sŏrov kutilmaydi. Eski server preview bermasa — avvalgidek ishlaydi.
 */
export function storeMenuIndexQuery(qc, restaurantId) {
  return {
    queryKey: ['store-menu', restaurantId, 'index'],
    queryFn: async ({ signal }) => {
      const res = await api.getMenuIndex(restaurantId, { preview: STORE_MENU_PREVIEW, signal });
      const preview = res?.preview;
      if (preview && typeof preview === 'object' && (res.previewLimit ?? STORE_MENU_PAGE) === STORE_MENU_PAGE) {
        for (const [section, page] of Object.entries(preview)) {
          const key = ['store-menu', restaurantId, 'items', section];
          // Bŏlimda allaqaçon (kŏproq) sahifa bŏlsa — tegilmaydi
          if (page && Array.isArray(page.items) && !qc.getQueryData(key)) {
            qc.setQueryData(key, { pages: [page], pageParams: [''] });
          }
        }
      }
      if (res && typeof res === 'object') {
        const { preview: _p, previewLimit: _l, ...index } = res;
        return index;
      }
      return res;
    },
    staleTime: 60_000,
  };
}

export const useStoreMenuIndex = (restaurantId, enabled) => {
  const qc = useQueryClient();
  return useQuery({
    ...storeMenuIndexQuery(qc, restaurantId),
    enabled: !!restaurantId && !!enabled,
  });
};

export const useStoreMenuSection = (restaurantId, section, enabled) =>
  useInfiniteQuery({
    queryKey: ['store-menu', restaurantId, 'items', section],
    queryFn: ({ pageParam, signal }) => api.getMenuItems(restaurantId, { section, cursor: pageParam || '', limit: STORE_MENU_PAGE, signal }),
    initialPageParam: '',
    getNextPageParam: (last) => (last?.hasMore && last?.nextCursor ? last.nextCursor : undefined),
    enabled: !!restaurantId && !!enabled,
    staleTime: 60_000,
  });

// Prefetch — restoran kartasiga tegilганда menyuни oldindan yuklaydi (tezkorlik).
// Dŏkon bŏlsa tŏliq rŏyxat EMAS, faqat bŏlimlar rŏyxati olinadi (minglab mahsulot oldindan yuklanmasin).
/*
 * hint — kartadagi restoran (dŏkonmi yoki yŏqmi ma'lum). Berilsa, restoran va menyu
 * PARALLEL sŏraladi (ilgari: avval restoran, kelgaç menyu — ikki marta kutiş).
 */
export function usePrefetchRestaurant() {
  const qc = useQueryClient();
  return useCallback((id, hint = null) => {
    if (!id) return;
    const menu = (store) => {
      if (store) {
        qc.prefetchQuery(storeMenuIndexQuery(qc, id));
        qc.prefetchQuery({ queryKey: ['market', 'categories'], queryFn: ({ signal }) => api.getMarketCategories({ signal }), staleTime: 60_000 });
      } else {
        qc.prefetchQuery({ queryKey: ['dishes', id], queryFn: ({ signal }) => api.getDishes(id, { signal }) });
      }
    };
    if (hint) menu(isStoreRestaurant(hint));
    qc.ensureQueryData({ queryKey: ['restaurant', id], queryFn: ({ signal }) => api.getRestaurant(id, { signal }), revalidateIfStale: true })
      .then((r) => { if (!hint) menu(isStoreRestaurant(r)); })
      .catch(() => {});
  }, [qc]);
}

/* ═══ LOKMA MARKET ═══ */

/*
 * Bŏlim ruxsatlari (Market / Tŏyxonalar tugmalari). Xato bŏlsa — hammasi
 * yopiq (tugma çiqmaydi): server eski bŏlsa ham boş sahifa buziлmaydi.
 * Kiriş (token) ŏzgarsa qayta sŏraladi — kalitda token borligi.
 */
export const useFeatures = (authStatus) =>
  useQuery({
    queryKey: ['features', authStatus || 'none'],
    queryFn: async ({ signal }) => {
      try { return await api.getFeatures({ signal }); } catch { return { market: false, wedding: false }; }
    },
    staleTime: 5 * 60_000,
  });

export const useMarketCategories = (enabled = true) =>
  useQuery({
    queryKey: ['market', 'categories'],
    queryFn: ({ signal }) => api.getMarketCategories({ signal }),
    // Admin faol/nofaol qilgan kategoriya tez kŏrinsin (server ham 60 soniya keşlaydi)
    staleTime: 60_000,
    enabled,
  });

export const useMarketStores = (enabled = true) =>
  useQuery({
    queryKey: ['market', 'stores'],
    queryFn: ({ signal }) => api.getMarketStores({ signal }),
    enabled,
  });

export const useMarketBanners = (enabled = true) =>
  useQuery({
    queryKey: ['banners', 'market'],
    queryFn: async ({ signal }) => {
      try { return await api.getMarketBanners({ signal }); } catch { return []; }
    },
    staleTime: 10 * 60_000,
    enabled,
  });
