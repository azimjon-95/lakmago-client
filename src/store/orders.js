import { create } from 'zustand';
import { api } from '@/api';
import { calcDeliveryFee, calcServiceFee } from '@/lib/pricing';

// Backenddan kelgan Order'larni mijoz ekranidagi "subOrder" formatiga ŏgiradi.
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
    // Soxta qiymat yŏq: kuryer ismi va taxminiy vaqt faqat serverdan (OrderTrack — /orders/:id/track)
    etaMinutes: o.etaMinutes ?? null,
    status: o.status === 'pending' ? 'accepted' : o.status,
    // Haqiqiy holat ("kutilmoqda" ham) — nişon va kuzatuv tŏğri kŏrsatişi uçun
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

  // Buyurtma beriş — backendga batch yuboradi, javobni activeOrder qiladi.
  placeOrder: async (groups, total, address, paymentLabel, paymentMethod, phone, useBonus = 0, opts = {}) => {
    // MongoDB ObjectId formatи (24 belgili hex) — eski/notŏğri ID'ni oldindan aniqlaymiz
    const isObjectId = (v) => typeof v === 'string' && /^[a-f\d]{24}$/i.test(v);
    const pickId = (obj) => String(obj?._id || obj?.id || '');

    // Tekşiruv: savatda eski (mock) ID qolgan bŏlsa — aniq xato beramiz
    for (const g of groups) {
      const rid = pickId(g.restaurant);
      if (!isObjectId(rid)) {
        throw new Error('STALE_CART_ID');
      }
    }

    // Backend uçun payload
    const payload = {
      address,
      phone,
      /*
       * Haqiqiy tanlañan tizim yuboriladi (masalan 'click').
       * ILGARI cash'dan boşqa HAMMA narsa 'payme' bŏlib ketardi —
       * Click bilan tŏlanayotgan buyurtma ham tŏlañuña qadar
       * bazada "Payme" bŏlib turardi (admin panelda çalkaşlik).
       * Tŏlov oqimi buña boğliq EMAS: havola provider bilan
       * alohida sŏraladi, tŏlov ŏtgaç server baribir haqiqiy
       * nomni yozadi. Server qabul qilmaydigan nom bŏlsa — eski
       * xatti-harakat ('payme') saqlanadi.
       */
      paymentMethod: paymentMethod === 'cash'
        ? 'cash'
        : (['click', 'payme', 'uzum'].includes(paymentMethod) ? paymentMethod : 'payme'),
      paymentLabel,
      useBonus,
      // Yetkaziş turi va vaqt (olib ketiş / belgilañan vaqt)
      fulfillment: opts.fulfillment || 'delivery',
      timingMode: opts.timingMode || 'asap',
      ...(opts.scheduledFor ? { scheduledFor: opts.scheduledFor } : {}),

      /*
       * ═══ MANZIL KOORDINATALARI ═══
       *
       * XATO TUZATILDI: CartPage bu qiymatlarni `opts` orqali
       * berardi, lekin ular sŏrov tanasiga QŎSHILMASDI. Server
       * va kuryer paneli ularni qabul qilişga tayyor edi, ya'ni
       * kuryerga har doim `lat/lng: null` borardi va yetkaziş
       * blokida "Yŏl kŏrsatiş" umuman chiqmasdi.
       *
       * Ikkalasi ham bŏlgandagina yuboriladi: bittasi yetişmasa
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
        // Server bu qiymatlarni QAYTA hisoblaydi — bu faqat
        // ma'lumot uchun. Mantiq lib/pricing.js da.
        deliveryFee: calcDeliveryFee(g.subtotal, g.restaurant, opts.fulfillment === 'pickup'),
        serviceFee: calcServiceFee(g.subtotal, g.restaurant),
        // Taxminiy vaqt: restoran oraliğiniñ ŎRTASI (tasodifiy emas); haqiqiy ETA serverda hisoblanadi
        etaMinutes: Math.round((g.restaurant.deliveryMin + g.restaurant.deliveryMax) / 2),
      })),
    };

    // Backendga yuboramiz (xato bŏlsa yuqoriга uzatiladi — mock yŏq)
    const res = await api.createOrder(payload);
    const groupId = res.groupId;

    /*
     * MUHIM: status qattiq yozilmaydi ('accepted' EMAS).
     *
     * ILGARI bu yerda har doim `status: 'accepted'` deb
     * yozilardi - server buyurtmani 'awaiting_payment' bilan
     * yaratgan bŏlsa ham (karta tŏlovi hali amalga
     * oşmagan). Natijada mijoz tŏlovni hali boşlamasdan
     * turib "Qabul qilindi" degan progressni kŏrardi.
     *
     * Endi serverniñ HAQIQIY statusi ishlatiladi. 'pendinğ
     * (naqd, darhol restoraña ketadi) 'accepted' deb
     * kŏrsatiladi - bu tŏğri, çunki naqd buyurtma
     * haqiqatan ham qabul qilingan. 'awaiting_payment' esa
     * ŎZGARTIRILMAYDI - pastda activateOrder() şuni
     * tekşiradi va faqat pul yeçilgaç chaqiriladi.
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
        // Haqiqiy holat ("kutilmoqda" ham) — nişon va kuzatuv tŏğri kŏrsatişi uçun
        rawStatus: o.status,
        courierName: o.courierName || '',
        rated: false,
      };
    });

    const order = {
      id: groupId, groupId, subOrders, address, paymentLabel,
      paymentMethod, total, createdAt: Date.now(),
      // Tŏlov havolasi uçun — birinçi buyurtma ID si
      // (bir neçta restoran bŏlsa har biriga alohida tŏlov kerak,
      //  hozirça birinçisiga yŏnaltiramiz)
      orderId: res.orders[0] ? String(res.orders[0]._id) : null,
      orderIds: res.orders.map((o) => String(o._id)),
    };

    /*
     * activeOrder FAQAT haqiqatan faol bŏlsa ŏrnatiladi -
     * ya'ni heç bŏlmasa bitta sub-buyurtma 'awaiting_payment'
     * DAN BOŞQA holatda bŏlsa.
     *
     * Sof karta tŏlovida (barcha sub-buyurtmalar
     * awaiting_payment) - activeOrder BU YERDA
     * ŏrnatilmaydi. CartPage.jsx pul yeçilganini
     * tasdiqlagaç activateOrder() ni chaqiradi.
     */
    const hasConfirmed = subOrders.some((s) => s.status !== 'awaiting_payment');
    if (hasConfirmed) set({ activeOrder: order });

    return order;
  },

  /**
   * Karta tŏlovi TASDIQLAÑANDAN keyin çaqiriladi
   * (CartPage.jsx, serverdan isPaid:true kelgaç).
   * placeOrder() qaytargan `order` obyektini oladi va uni
   * activeOrder qiladi - bu yerda alohida server sŏrovi
   * qilinmaydi, çaqiruvçi allaqaçon tekshirgan.
   */
  activateOrder: (order) => set({ activeOrder: order }),

  // Faol buyurtmani backenddan tiklaş (sahifa yañilanганda)
  /*
   * Server — HAQIQAT MANBAI. Sahifa yañilañanda ham, davriy sinxronizatsiyada ham chaqiriladi.
   * Serverda faol buyurtma YŎQ bŏlsa (yakunlangan/bekor qiliñan) — mahalliy nişon ham tozalanadi.
   * Istisno: faqat karta tŏlovi kutilayotgan buyurtma (activateOrder hali çaqirilmagan) — tegilmaydi.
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
      // e'tiborsiz (faol buyurtma yŏq yoki tarmoq xatosi)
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

  // Socket'dan kelgan status (backendId bŏyiça topadi)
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
     * XATO TUZATILDI: şart `sub?.backendId && !DEMO` edi, `DEMO`
     * esa heç qayerda aniqlanmagan — olib taşlañan demo
     * rejimidan qolgan qoldiq. Mijoz "Ha, oldim" tugmasini bosganda
     * ReferenceError çiqib, baho serverga UMUMAN bormasdi va
     * yetkaziş tasdiqlanmasdi.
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
