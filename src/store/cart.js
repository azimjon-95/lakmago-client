import { create } from 'zustand';
import { dishUnitPrice } from '@/lib/dishPricing';
import { persist, createJSONStorage } from 'zustand/middleware';














function buildKey(dishId, options) {
  const optIds = options.map((o) => o.id).sort().join('-');
  return `${dishId}__${optIds}`;
}

/*
 * Narx YAGONA manbadan (lib/dishPricing.js): hajm/razmer tanlansa
 * uniñ narxi taom narxini ALMAŞTIRADI, qŏşimçalar QŎSHILADI.
 * Avval hamma tanlov qŏşilardi — hajmlarda narx ikki-uch barobar
 * oşib ketardi.
 */
function unitPrice(dish, options) {
  return dishUnitPrice(dish, options || []);
}

export const useCart = create(
  persist(
    (set, get) => ({
  items: [],

  addItem: (dish, quantity, selectedOptions, note) => {
    const key = buildKey(dish.id, selectedOptions);
    set((state) => {
      const existing = state.items.find((i) => i.key === key);
      let items;
      if (existing) {
        items = state.items.map((i) =>
        i.key === key ? { ...i, quantity: i.quantity + quantity } : i
        );
      } else {
        items = [
        ...state.items,
        { key, dish, quantity, selectedOptions, note, unitPrice: unitPrice(dish, selectedOptions) }];

      }
      return { items };
    });
  },

  incrementByDish: (dishId) => {
    const item = get().items.find((i) => i.dish.id === dishId);
    if (item) get().addItem(item.dish, 1, item.selectedOptions, item.note);
  },

  decrement: (key) =>
  set((state) => ({
    items: state.items.
    map((i) => i.key === key ? { ...i, quantity: i.quantity - 1 } : i).
    filter((i) => i.quantity > 0)
  })),

  removeItem: (key) =>
  set((state) => ({ items: state.items.filter((i) => i.key !== key) })),

  clear: () => set({ items: [] }),

  /** Bitta restoran taomlarini savatdan olib tashlaydi. */
  removeRestaurant: (restaurantId) => set((state) => ({
    items: state.items.filter(
      (i) => String(i.dish?.restaurantId) !== String(restaurantId),
    ),
  })),

  totalCount: () => get().items.reduce((sum, i) => sum + i.quantity, 0),

  totalPrice: () => get().items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0),

  // Savatçani restoranlar bŏyiça guruhlaş — checkout va kŏp-restoranli
  // buyurtma yaratişda işlatiladi (har restoran ŏz sub-buyurtmasini oladi)
  // Restoran ma'lumoti taomniñ ŏzidan olinadi (mock'ga boğliq emas)
  restaurantGroups: () => {
    const map = new Map();
    // Buzuq element bŏlsa ŏtkazib yuboramiz — eski
    // localStorage ma'lumoti tŏliq bŏlmasligi mumkin
    get().items.forEach((item) => {
      if (!item?.dish?.restaurantId) return;
      const rid = item.dish.restaurantId;
      if (!map.has(rid)) map.set(rid, { items: [], meta: item.dish });
      map.get(rid).items.push(item);
    });
    return Array.from(map.entries()).map(([restaurantId, { items, meta }]) => ({
      restaurant: {
        id: restaurantId,
        name: meta.restaurantName || meta.restaurant?.name || 'Restoran',
        tint: meta.restaurantTint || meta.restaurant?.tint || '#3D2A10',
        icon: meta.restaurantIcon || meta.restaurant?.icon || 'tools-kitchen-2',
        deliveryMin: meta.restaurantDeliveryMin ?? meta.restaurant?.deliveryMin ?? 25,
        deliveryMax: meta.restaurantDeliveryMax ?? meta.restaurant?.deliveryMax ?? 40,
        deliveryFee: meta.restaurantDeliveryFee ?? meta.restaurant?.deliveryFee ?? 0,
        /*
         * Naqd qabul qilinadimi. `undefined` bŏlsa (eski savat
         * yoki eski server) — ruxsat deb qaraladi, ya'ni avvalgi
         * xatti-harakat saqlanadi. Faqat aniq `false` bŏlsagina
         * naqd tanlovi yashiriladi.
         */
        cashEnabled: meta.restaurantCashEnabled ?? meta.restaurant?.cashEnabled ?? true,
        // Yetkaziş şartlari — savatda hisob uçun
        freeDeliveryThreshold:
          meta.restaurantFreeDeliveryThreshold ?? meta.restaurant?.freeDeliveryThreshold ?? 0,
        minOrderAmount:
          meta.restaurantMinOrderAmount ?? meta.restaurant?.minOrderAmount ?? 0,
        prepMinutes: meta.restaurantPrepMinutes ?? meta.restaurant?.prepMinutes ?? 20,
        // Xizmat haqi — savatda kŏrsatiş uçun
        serviceFeePercent:
          meta.restaurantServiceFeePercent ?? meta.restaurant?.serviceFeePercent ?? 0,
        // Ŏzi olib ketiş çegirmasi
        pickupDiscountPercent:
          meta.restaurantPickupDiscountPercent ?? meta.restaurant?.pickupDiscountPercent ?? 0,
        // Iş vaqti — yopiq restoran taomlari savatdan çiqadi
        openTime: meta.restaurantOpenTime ?? meta.restaurant?.openTime ?? '',
        closeTime: meta.restaurantCloseTime ?? meta.restaurant?.closeTime ?? '',
        // Iş kunlari — dam oliş kunida savatdan çiqadi / buyurtma berilmaydi
        workingDays: meta.restaurantWorkingDays ?? meta.restaurant?.workingDays ?? [],
      },
      items,
      subtotal: items.reduce((s, i) => s + i.unitPrice * i.quantity, 0),
    }));
  }
}),
    {
      name: 'lokma-cart',
      storage: createJSONStorage(() => localStorage),
      // Faqat taomlar saqlanadi — funksiyalar emas
      partialize: (state) => ({ items: state.items }),

      // Saqlañan ma'lumot tuzilmasi ŏzgarsa eskisi taşlanadi
      version: 2,
      migrate: () => ({ items: [] }),

      /**
       * Yuklañandan keyin buzuq elementlarni tozalaymiz.
       *
       * Eski versiyada saqlañan yoki yarim yozilgan element
       * butun savatni buzişi mumkin.
       */
      onRehydrateStorage: () => (state) => {
        if (!state?.items?.length) return;

        const clean = state.items.filter(
          (i) => i?.dish?.restaurantId && i?.dish?.name
            && Number.isFinite(i.unitPrice) && i.quantity > 0,
        );

        if (clean.length !== state.items.length) {
          state.items = clean;
        }
      },
    },
  ),
);
