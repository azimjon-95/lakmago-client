import { create } from 'zustand';
import { api } from '@/api';
import { calcDeliveryFee, calcServiceFee } from '@/lib/pricing';
import { getCheckoutKey, cartSignature, clearCheckoutKey } from '@/lib/checkoutKey';
import { cleanNote } from '@/lib/orderNote';

// Backenddan kelgan Order'larni mijoz ekranidagi "subOrder" formatiga o'giradi.
function toSubOrder(o, i) {
  return {
    id: String(o._id),
    backendId: String(o._id),
    restaurant: o.restaurant || {
      id: o.restaurantId,
      name: o.restaurantName,
      tint: '#3D2A10',
      icon: 'ti-tools-kitchen-2',
      deliveryMin: 25,
      deliveryMax: 40,
      lat: o.restaurantLat ?? null,
      lng: o.restaurantLng ?? null,
      phone: o.restaurantPhone || '',
      imageUrl: o.restaurantImage || '',
      address: o.restaurantAddress || '',
    },
    items: o.items?.map((it) => ({
      dish: { name: it.name, ...it },
      quantity: it.quantity,
      unitPrice: it.unitPrice,
    })) || o.itemsRaw || [],
    subtotal: o.subtotal,
    deliveryFee: o.deliveryFee ?? 0,
    total: o.total,
    // Soxta qiymat yo'q: kuryer ismi va taxminiy vaqt faqat serverdan (OrderTrack — /orders/:id/track)
    etaMinutes: o.etaMinutes ?? null,
    status: o.status === 'pending' ? 'accepted' : o.status,
    // Haqiqiy holat ("kutilmoqda" ham) — nishon va kuzatuv to'g'ri ko'rsatishi uchun
    rawStatus: o.status,
    courierName: o.courierName || '',
    rated: !!o.rating,
    // Xarita + timeline
    addressLat: o.addressLat ?? null,
    addressLng: o.addressLng ?? null,
    address: o.address || '',
    distanceKm: o.distanceKm ?? null,
    restaurantLat: o.restaurantLat ?? null,
    restaurantLng: o.restaurantLng ?? null,
    restaurantPhone: o.restaurantPhone || '',
    restaurantImage: o.restaurantImage || '',
    acceptedAt: o.acceptedAt || null,
    readyAt: o.readyAt || null,
    deliveringAt: o.deliveringAt || null,
    deliveredAt: o.deliveredAt || null,
    createdAt: o.createdAt || null,
    orderNumber: o.dailyNumber != null
      ? String(o.dailyNumber)
      : (o.groupId || String(o._id)).slice(-8).toUpperCase(),
  };
}

export const useOrders = create((set, get) => ({
  activeOrder: null,
  pastOrders: [],
  reviews: {},

  // Buyurtma berish — backendga batch yuboradi, javobni activeOrder qiladi.
  placeOrder: async (groups, total, address, paymentLabel, paymentMethod, phone, useBonus = 0, opts = {}) => {
    // MongoDB ObjectId formatи (24 belgili hex) — eski/noto'g'ri ID'ni oldindan aniqlaymiz
    const isObjectId = (v) => typeof v === 'string' && /^[a-f\d]{24}$/i.test(v);
    const pickId = (obj) => String(obj?._id || obj?.id || '');
    // Restoranga ixtiyoriy izoh (tozalangan); payload va checkoutKey imzosi BIR manbadan oladi
    const noteFor = (g) => cleanNote(opts.notes?.[pickId(g.restaurant)] ?? opts.notes?.[String(g.restaurant?.id ?? '')]);
    const sigNotes = Object.fromEntries(groups.map((g) => [pickId(g.restaurant), noteFor(g)]).filter(([, v]) => v));

    // Tekshiruv: savatda eski (mock) ID qolgan bo'lsa — aniq xato beramiz
    for (const g of groups) {
      const rid = pickId(g.restaurant);
      if (!isObjectId(rid)) {
        throw new Error('STALE_CART_ID');
      }
    }

    // Backend uchun payload
    const payload = {
      address,
      phone,
      /*
       * Haqiqiy tanlangan tizim yuboriladi (masalan 'click').
       * ILGARI cash'dan boshqa HAMMA narsa 'payme' bo'lib ketardi —
       * Click bilan to'lanayotgan buyurtma ham to'langunga qadar
       * bazada "Payme" bo'lib turardi (admin panelda chalkashlik).
       * To'lov oqimi bunga bog'liq EMAS: havola provider bilan
       * alohida so'raladi, to'lov o'tgach server baribir haqiqiy
       * nomni yozadi. Server qabul qilmaydigan nom bo'lsa — eski
       * xatti-harakat ('payme') saqlanadi.
       */
      paymentMethod: paymentMethod === 'cash'
        ? 'cash'
        : (['click', 'payme', 'uzum'].includes(paymentMethod) ? paymentMethod : 'payme'),
      paymentLabel,
      useBonus,
      // Promokod: faqat kod yuboriladi — chegirma summasini server hisoblaydi (CLAUDE.md 5-qoida)
      ...(opts.promoCode ? { promoCode: String(opts.promoCode).trim().slice(0, 40) } : {}),
      // Yetkazish turi va vaqt (olib ketish / belgilangan vaqt)
      fulfillment: opts.fulfillment || 'delivery',
      timingMode: opts.timingMode || 'asap',
      ...(opts.scheduledFor ? { scheduledFor: opts.scheduledFor } : {}),

      /*
       * ═══ MANZIL KOORDINATALARI ═══
       *
       * XATO TUZATILDI: CartPage bu qiymatlarni `opts` orqali
       * berardi, lekin ular so'rov tanasiga QO'SHILMASDI. Server
       * va kuryer paneli ularni qabul qilishga tayyor edi, ya'ni
       * kuryerga har doim `lat/lng: null` borardi va yetkazish
       * blokida "Yo'l ko'rsatish" umuman chiqmasdi.
       *
       * Ikkalasi ham bo'lgandagina yuboriladi: bittasi yetishmasa
       * xarita nuqtani aniqlay olmaydi. NaN ham rad etiladi —
       * bazaga yaroqsiz son tushmasin.
       */
      ...(() => {
        const lat = Number(opts.addressLat);
        const lng = Number(opts.addressLng);
        const valid = opts.addressLat != null && opts.addressLng != null
          && Number.isFinite(lat) && Number.isFinite(lng);
        return valid ? { addressLat: lat, addressLng: lng } : {};
      })(),
      ...(opts.addressNote != null && String(opts.addressNote).trim()
        ? { addressNote: String(opts.addressNote).trim() }
        : {}),
      orders: groups.map((g) => ({
        restaurantId: pickId(g.restaurant),
        restaurantName: g.restaurant.name,
        items: g.items.map((it) => ({
          dishId: pickId(it.dish),
          name: it.dish.name,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          selectedOptions: it.selectedOptions?.map((o) => ({ name: o.name, price: o.price })) || [],
          note: it.note,
        })),
        subtotal: g.subtotal,
        // Mijozning shu restoranga IXTIYORIY izohi — faqat bo'sh bo'lmasa yuboriladi (server baribir tozalaydi)
        ...(noteFor(g) ? { customerNote: noteFor(g) } : {}),
        // Server bu qiymatlarni QAYTA hisoblaydi — bu faqat
        // ma'lumot uchun. Mantiq lib/pricing.js da.
        deliveryFee: calcDeliveryFee(g.subtotal, g.restaurant, opts.fulfillment === 'pickup'),
        // Mijoz ekranda ko'rgan (serverdan olingan) narx: u orada o'zgarsa server 409 DELIVERY_FEE_CHANGED qaytaradi, jimgina boshqa narx yozmaydi
        ...(Number.isFinite(opts.expectedFees?.[pickId(g.restaurant)]) ? { expectedDeliveryFee: opts.expectedFees[pickId(g.restaurant)] } : {}),
        serviceFee: calcServiceFee(g.subtotal, g.restaurant),
        // Taxminiy vaqt: restoran oralig'ining O'RTASI (tasodifiy emas); haqiqiy ETA serverda hisoblanadi
        etaMinutes: Math.round((g.restaurant.deliveryMin + g.restaurant.deliveryMax) / 2),
      })),
    };

    /*
     * Bir nechta restoran + karta: bitta umumiy to'lov guruhi. Takroriy bosish/tarmoq qayta urinishi
     * ikkinchi guruh yaratmasligi uchun checkoutKey yuboriladi (bir xil savat → bir xil key, qayta urinishlarda ham).
     * Naqd va bitta restoran — eski oqim, key YUBORILMAYDI.
     */
    if (payload.paymentMethod !== 'cash' && groups.length >= 2) {
      payload.checkoutKey = getCheckoutKey(cartSignature({
        groups,
        fulfillment: payload.fulfillment,
        addressLat: payload.addressLat,
        addressLng: payload.addressLng,
        timingMode: payload.timingMode,
        scheduledFor: payload.scheduledFor,
        paymentMethod: payload.paymentMethod,
        notes: sigNotes,
      }));
    }

    // Backendga yuboramiz (xato bo'lsa yuqoriга uzatiladi — mock yo'q)
    let res;
    try {
      res = await api.createOrder(payload);
    } catch (e) {
      /*
       * Avvalgi guruh to'lovi muddati o'tib bekor qilingan (shu kalit bilan): kalit tozalanadi va BIR marta
       * yangi kalit bilan qayta yuboriladi. Eski guruh qaytarilmaydi — mijoz o'lik havolaga tushmaydi.
       */
      if (e?.code === 'CHECKOUT_KEY_EXPIRED' && payload.checkoutKey) {
        clearCheckoutKey();
        payload.checkoutKey = getCheckoutKey(cartSignature({
          groups,
          fulfillment: payload.fulfillment,
          addressLat: payload.addressLat,
          addressLng: payload.addressLng,
          timingMode: payload.timingMode,
          scheduledFor: payload.scheduledFor,
          paymentMethod: payload.paymentMethod,
          notes: sigNotes,
        }));
        res = await api.createOrder(payload);
      } else {
        throw e;
      }
    }
    const groupId = res.groupId;

    /*
     * MUHIM: status qattiq yozilmaydi ('accepted' EMAS).
     *
     * ILGARI bu yerda har doim `status: 'accepted'` deb
     * yozilardi - server buyurtmani 'awaiting_payment' bilan
     * yaratgan bo'lsa ham (karta to'lovi hali amalga
     * oshmagan). Natijada mijoz to'lovni hali boshlamasdan
     * turib "Qabul qilindi" degan progressni ko'rardi.
     *
     * Endi serverning HAQIQIY statusi ishlatiladi. 'pending'
     * (naqd, darhol restoranga ketadi) 'accepted' deb
     * ko'rsatiladi - bu to'g'ri, chunki naqd buyurtma
     * haqiqatan ham qabul qilingan. 'awaiting_payment' esa
     * O'ZGARTIRILMAYDI - pastda activateOrder() shuni
     * tekshiradi va faqat pul yechilgach chaqiriladi.
     */
    const subOrders = res.orders.map((o, i) => {
      const g = groups[i];
      return {
        id: String(o._id),
        backendId: String(o._id),
        restaurant: g?.restaurant || { id: o.restaurantId, name: o.restaurantName },
        items: g?.items || [],
        subtotal: o.subtotal,
        etaMinutes: o.etaMinutes ?? null,
        status: o.status === 'pending' ? 'accepted' : o.status,
        // Haqiqiy holat ("kutilmoqda" ham) — nishon va kuzatuv to'g'ri ko'rsatishi uchun
        rawStatus: o.status,
        courierName: o.courierName || '',
        rated: false,
      };
    });

    const order = {
      id: groupId, groupId, subOrders, address, paymentLabel,
      paymentMethod, total, createdAt: Date.now(),
      // To'lov havolasi uchun — birinchi buyurtma ID si
      // (bir nechta restoran bo'lsa har biriga alohida to'lov kerak,
      //  hozircha birinchisiga yo'naltiramiz)
      orderId: res.orders[0] ? String(res.orders[0]._id) : null,
      orderIds: res.orders.map((o) => String(o._id)),
    };

    /*
     * activeOrder FAQAT haqiqatan faol bo'lsa o'rnatiladi -
     * ya'ni hech bo'lmasa bitta sub-buyurtma 'awaiting_payment'
     * DAN BOSHQA holatda bo'lsa.
     *
     * Sof karta to'lovida (barcha sub-buyurtmalar
     * awaiting_payment) - activeOrder BU YERDA
     * o'rnatilmaydi. CartPage.jsx pul yechilganini
     * tasdiqlagach activateOrder() ni chaqiradi.
     */
    const hasConfirmed = subOrders.some((s) => s.status !== 'awaiting_payment');
    if (hasConfirmed) set({ activeOrder: order });

    return order;
  },

  /**
   * Karta to'lovi TASDIQLANGANDAN keyin chaqiriladi
   * (CartPage.jsx, serverdan isPaid:true kelgach).
   * placeOrder() qaytargan `order` obyektini oladi va uni
   * activeOrder qiladi - bu yerda alohida server so'rovi
   * qilinmaydi, chaqiruvchi allaqachon tekshirgan.
   */
  activateOrder: (order) => set({ activeOrder: order }),

  // Faol buyurtmani backenddan tiklash (sahifa yangilanганda)
  /*
   * Server — HAQIQAT MANBAI. Sahifa yangilanganda ham, davriy sinxronizatsiyada ham chaqiriladi.
   * Serverda faol buyurtma YO'Q bo'lsa (yakunlangan/bekor qilingan) — mahalliy nishon ham tozalanadi.
   * Istisno: faqat karta to'lovi kutilayotgan buyurtma (activateOrder hali chaqirilmagan) — tegilmaydi.
   */
  loadActive: async () => {
    try {
      const orders = await api.getActiveOrders();
      if (!orders || orders.length === 0) {
        const cur = get().activeOrder;
        if (cur && !cur.subOrders?.some((s) => s.rawStatus === 'awaiting_payment')) {
          set((state) => ({ pastOrders: [cur, ...state.pastOrders], activeOrder: null }));
        }
        return;
      }
      const groupId = orders[0].groupId;
      const sameGroup = orders.filter((o) => o.groupId === groupId);
      const subOrders = sameGroup.map(toSubOrder);
      const total = sameGroup.reduce((s, o) => s + o.total, 0);
      set({ activeOrder: { id: groupId, groupId, subOrders, address: sameGroup[0].address, total, createdAt: Date.now() } });
    } catch {
      // e'tiborsiz (faol buyurtma yo'q yoki tarmoq xatosi)
    }
  },

  updateSubOrderStatus: (orderId, subId, status) =>
    set((state) => {
      if (!state.activeOrder || state.activeOrder.id !== orderId) return state;
      return {
        activeOrder: {
          ...state.activeOrder,
          subOrders: state.activeOrder.subOrders.map((s) => (s.id === subId ? { ...s, status } : s)),
        },
      };
    }),

  // Socket'dan kelgan status (backendId bo'yicha topadi)
  applyBackendStatus: (backendId, status) =>
    set((state) => {
      if (!state.activeOrder) return state;
      const mapped = status === 'pending' ? 'accepted' : status;
      return {
        activeOrder: {
          ...state.activeOrder,
          subOrders: state.activeOrder.subOrders.map((s) =>
            s.backendId === backendId ? { ...s, status: mapped, rawStatus: status } : s,
          ),
        },
      };
    }),

  // Mijoz "Ha, oldim" + baho
  rateSubOrder: async (orderId, subId, rating, comment) => {
    const state = get();
    if (!state.activeOrder || state.activeOrder.id !== orderId) return;
    const sub = state.activeOrder.subOrders.find((s) => s.id === subId);

    /*
     * XATO TUZATILDI: shart `sub?.backendId && !DEMO` edi, `DEMO`
     * esa hech qayerda aniqlanmagan — olib tashlangan demo
     * rejimidan qolgan qoldiq. Mijoz "Ha, oldim" tugmasini bosganda
     * ReferenceError chiqib, baho serverga UMUMAN bormasdi va
     * yetkazish tasdiqlanmasdi.
     */
    if (sub?.backendId) {
      try { await api.confirmDelivery(sub.backendId, rating, comment); } catch { /* ignore */ }
    }

    set({
      activeOrder: {
        ...state.activeOrder,
        subOrders: state.activeOrder.subOrders.map((s) => (s.id === subId ? { ...s, rated: true, status: 'delivered' } : s)),
      },
    });
    if (sub) {
      set((s) => {
        const list = s.reviews[sub.restaurant.id] || [];
        const newReview = { name: 'Siz', rating, comment, date: 'hozir' };
        return { reviews: { ...s.reviews, [sub.restaurant.id]: [newReview, ...list] } };
      });
    }
  },

  finishOrder: () =>
    set((state) => ({
      pastOrders: state.activeOrder ? [state.activeOrder, ...state.pastOrders] : state.pastOrders,
      activeOrder: null,
    })),
}));
