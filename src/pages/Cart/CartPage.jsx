import { useBack } from '@/hooks/useBack';
import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '@/components/Icon';
import { DishPhoto } from '@/components/DishPhoto';
import { AddressSheet } from '@/components/AddressSheet';
import { OrderConfirmModal } from '@/components/OrderConfirmModal';
import { AddressEditSheet } from '@/components/AddressEditSheet';
import { CoCard, CoOption, ScooterBadge, DocIcon, TruckIcon, ClockIcon, ArrowRightIcon } from './CheckoutParts';
import { PaymentPickerSheet } from './PaymentPickerSheet';
import { CashLockedSheet } from '@/components/Restrictions/Restrictions';
import { syncPhoneToServer } from '@/lib/syncPhone';
import { canRequestContact, requestContactNow } from '@/lib/contactVerify';
import './CheckoutSections.css';
import { AddressFlow } from '@/components/AddressFlow/AddressFlow';
import { CurrentLocationSheet } from '@/components/CurrentLocationSheet';
import { useOneTimeAddress } from '@/store/oneTimeAddress';
import { orderAddressFields } from '@/lib/oneTimeAddress';
import { buildDeviceFields } from '@/lib/deviceFix';
import { useDeviceLocation } from '@/store/deviceLocation';
import { useCart } from '@/store/cart';
import { useUser } from '@/store/user';
import { useOrders } from '@/store/orders';
import { useT } from '@/i18n';
import { formatSom } from '@/lib/utils';
import { calcDeliveryFee, calcServiceFee, checkMinOrder, freeDeliveryGap, calcPickupDiscount, minOrderRestaurant } from '@/lib/pricing';
import { isOpenNow, isOffToday, workDaysLabel } from '@/lib/workHours';
import { useCartCleanup } from '@/hooks/useCartCleanup';
import { api, getAuthToken } from '@/api';
import { haptic, getTelegram, hasTelegramBack } from '@/lib/telegram';
import { useDishes, useRestaurants } from '@/hooks/queries';
import { useDeliveryTick, refreshDeliveryNow } from '@/lib/deliveryLive';
import { savePendingPayment, getPendingPayments, clearPendingPayment } from '@/lib/pendingPayment';
import { clearCheckoutKey } from '@/lib/checkoutKey';
import { OrderNote } from '@/components/Cart/OrderNote';
import TaxiNotice from '@/components/TaxiNotice/TaxiNotice';
import { loadNoteDrafts, saveNoteDrafts, clearNoteDrafts, notesForGroups, limitTyping } from '@/lib/orderNote';
import { setPendingIntent, clearPendingIntent } from '@/lib/pendingIntent';
import { useRequireAuth } from '@/hooks/useRequireAuth';
import { useRequireSubscription } from '@/hooks/useRequireSubscription';
import { useModalBackClose } from '@/hooks/useModalBackClose';
import { hasValidCoords, deliveryAddressCheck } from '@/lib/addressCoords';
import { GiftBonusBanner, GiftLines, useGiftQuote, applyFreeDeliveryPromo } from '@/components/GiftBonus/GiftBonus';
import { CheckoutRewards, isRewardError, promoErrorText } from './CheckoutRewards';
import './Cart.css';
import './CheckoutRedesign.css';
import { OrderSentOverlay } from './OrderSentOverlay';
import { CARD_PAYMENT_ENABLED, filterCardProviders } from '@/config/features';


// Karta ichidagi logolar (faqat ko'rinish) — dizayndagi tartib.
// Tizim nomlari va logolar bitta joyda: CheckoutParts.jsx → PAY_LOGOS.

/*
 * To'lov sahifasini ochish — ZAXIRA YO'L BILAN.
 *
 * MUAMMO (real qurilmada aniqlangan): "Ha, yuborish" bosilganda
 * buyurtma YARATILARDI va to'lov havolasi OLINARDI (server xatosi
 * yo'q — hech qanday ogohlantirish chiqmasdi), lekin Click sahifasi
 * OCHILMASDI. Tugma shunchaki oddiy holatiga qaytardi.
 *
 * SABAB: tg.openLink() foydalanuvchi bosishidan KEYIN, `await`
 * tugagach chaqiriladi — ya'ni brauzer nuqtai nazaridan bu endi
 * "foydalanuvchi harakati" (user gesture) doirasida emas. iOS
 * WKWebView bunday chaqiruvlarni jimgina bloklaydi: xato ham
 * bermaydi, hodisa ham yubormaydi.
 *
 * YECHIM: openLink chaqiriladi, so'ng 1 soniya kutiladi. Agar
 * ilova hamon ko'rinib tursa (ya'ni hech qayerga o'tilmagan),
 * o'sha oynaning o'zini to'lov manziliga yo'naltiramiz —
 * location.href user gesture talab qilmaydi, u har doim ishlaydi.
 *
 * Savat yo'qolmaydi: u localStorage'da saqlanadi va orderId
 * savePendingPayment() orqali yozib qo'yilgan, shuning uchun
 * Click'dan qaytgach holat avtomatik tekshiriladi.
 */
/*
 * To'lov sahifasini ochish.
 *
 * ═══ BU FUNKSIYA FAQAT FOYDALANUVCHI BOSISHI ICHIDA CHAQIRILADI ═══
 *
 * Sabab: iOS WKWebView `openLink` kabi chaqiruvlarni faqat
 * foydalanuvchi harakati (tap) doirasida bajaradi. Ilgari u
 * `await api.getPaymentLink()` tugagach chaqirilardi — bosish
 * konteksti allaqachon yopilgan bo'lardi va iOS chaqiruvni
 * JIMGINA bloklardi. Shuning uchun zaxira sifatida
 * `location.href` ishlatilardi, u esa Mini App'ning O'ZINI
 * Click sahifasiga almashtirib yuborardi:
 *   • orqaga qaytish tugmasi yo'qolardi
 *   • Click sahifasi to'liq ekranga chizilib, sarlavhasi
 *     Telegram tugmalari ostiga kirib ketardi
 *
 * ENDI: havola oldindan olinadi, mijozga tugma ko'rsatiladi va
 * u BOSGANDA shu funksiya ishlaydi. Chaqiruv haqiqiy bosish
 * ichida bo'lgani uchun `openLink` ishonchli ishlaydi —
 * Telegram Click'ni O'Z ichki brauzerida ochadi: to'g'ri
 * joylashuv, o'z sarlavhasi va orqaga/yopish tugmasi bilan.
 */
function openPaymentUrl(url) {
  const tg = getTelegram();
  try {
    if (tg?.openLink) { tg.openLink(url); return; }
  } catch { /* pastdagi zaxira ishlaydi */ }
  // Telegram tashqarisida (oddiy brauzer) — yangi oyna
  try {
    if (window.open(url, '_blank')) return;
  } catch { /* bloklangan */ }
  window.location.href = url;
}



export function CartPage() {
  const navigate = useNavigate();
  const goBack = useBack();
  const t = useT();
  const { ensureAuth, AuthGate } = useRequireAuth();
  const placeOrderRef = useRef(null);
  const { ensureSubscription, SubscriptionGate } = useRequireSubscription();
  // Selectorlar alohida — useCart() to'liq obyekt qaytaradi va
  // har store o'zgarishida qayta render bo'ladi.
  const items = useCart((s) => s.items);
  const addItem = useCart((s) => s.addItem);
  const decrement = useCart((s) => s.decrement);
  const removeItem = useCart((s) => s.removeItem);
  // Buyurtma tasdiqlash modali — REACT HOOKLAR QOIDASI: bu yerda,
  // pastdagi "savat bo'sh" erta return'idan OLDIN e'lon qilinishi
  // SHART. Avval pastda edi — buyurtma yuborilgach savat
  // tozalanib (items.length===0 bo'lib) komponent erta return'ga
  // tushardi, lekin bu hook oldingi renderda chaqirilgan edi —
  // "Rendered fewer hooks than expected" xatosi shu tufayli
  // chiqardi. Endi barcha shart-sharoitlarda bir xil sonda
  // hook chaqiriladi.
  // Rasmiylashtirish oynasi: null | 'address' (manzilni tasdiqlash) | 'pay' (to'lov usuli)
  const [checkout, setCheckout] = useState(null);
  /*
   * Restoranlarga IXTIYORIY izohlar { restaurantId: matn } — qoralama saqlanadi (karta to'lovida savat ham saqlanadi, 3-qoida).
   * Faqat savat bo'shaganda/buyurtma yakunlanganda o'chadi (resetNotes). Yuborishda bo'shlari tashlab ketiladi.
   */
  const [notes, setNotes] = useState(() => loadNoteDrafts());
  const resetNotes = () => { clearNoteDrafts(); setNotes({}); };
  useEffect(() => { saveNoteDrafts(notes); }, [notes]);
  const totalPrice = useCart((s) => s.totalPrice);
  const totalCount = useCart((s) => s.totalCount);
  const restaurantGroups = useCart((s) => s.restaurantGroups);
  const itemCount = totalCount();
  const user = useUser((s) => s.user);
  const updateUser = useUser((s) => s.updateUser);
  const addAddress = useUser((s) => s.addAddress);
  const setDefaultAddress = useUser((s) => s.setDefaultAddress);
  const updateAddress = useUser((s) => s.updateAddress);
  // Bir martalik "Hozirgi joyim" manzili: xotirada, FAQAT shu buyurtma uchun (lib/oneTimeAddress.js). Saqlangan manzillarga aralashmaydi.
  const oneTimeAddress = useOneTimeAddress((s) => s.address);
  const setOneTime = useOneTimeAddress((s) => s.set);
  const clearOneTime = useOneTimeAddress((s) => s.clear);
  const lastPaymentMethod = useUser((s) => s.lastPaymentMethod);
  const setLastPaymentMethod = useUser((s) => s.setLastPaymentMethod);
  const placeOrder = useOrders((s) => s.placeOrder);

  // Yetkazish narxi — masofaga qarab serverda hisoblanadi
  const [quotes, setQuotes] = useState({});
  const [quoteLoading, setQuoteLoading] = useState(false);
  // Narx QAYSI manzil+savat uchun hisoblangani — manzil almashganda eski narx
  // "yangi" deb ko'rsatilmasin (tasdiqlash qadami shunga qarab tugmani bloklaydi)
  const [quotesKey, setQuotesKey] = useState('');
  const [showAddressEdit, setShowAddressEdit] = useState(false);

  // Yopilgan restoran taomlari savatdan avtomatik chiqadi
  const [removedNote, setRemovedNote] = useState(null);

  useCartCleanup((name) => {
    setRemovedNote(`${name} yopilgani uchun taomlari savatdan olib tashlandi`);
    setTimeout(() => setRemovedNote(null), 6000);
  });

  // Manzil yoki savat o'zgarganda yetkazish narxi qayta so'raladi.
  // Effekt selectedAddress e'lon qilingandan KEYIN turadi —
  // pastga qarang. (Bog'liqlik massivi render paytida
  // hisoblanadi, shuning uchun tartib muhim.)

  // Sahifa ochilganda tepadan boshlanadi.
  // Aks holda oldingi sahifadagi scroll holati saqlanib qoladi.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    // Ichki scroll konteyner bo'lsa uni ham
    document.querySelector('.cart-scroll')?.scrollTo({ top: 0 });
  }, []);

  /*
   * ═══ KUTILAYOTGAN TO'LOVNI TEKSHIRISH ═══
   *
   * null        — kutilayotgan to'lov yo'q, savat oddiy holatda
   * 'checking'  — serverdan javob kutilmoqda
   * { unpaid }  — tekshirildi, HALI TO'LANMAGAN (mijoz Click'dan
   *               to'lamasdan qaytgan bo'lishi mumkin)
   *
   * Tekshirish IKKI holatda ishga tushadi: sahifa ochilganda
   * (mount) VA mijoz Telegram WebApp'ga qaytganda
   * (visibilitychange/focus) — aynan Click'dan qaytgan payt shu.
   */
  const [pendingCheck, setPendingCheck] = useState(null);
  /*
   * Buyurtma yuborildi → kuzatuv sahifasiga yumshoq o'tish (faqat ko'rinish + manzil). `sent = { to, kind }`.
   * Chaqiriladigan joylar: NAQD buyurtma yaratilgach; KARTA — faqat server isPaid:true tasdiqlagach (CLAUDE.md 1-qoida).
   * Buyurtma ID bo'lmasa — eski yo'l (/orders). replace: orqaga bosilganda bo'sh savat/oyna qaytmasin.
   */
  const [sent, setSent] = useState(null);
  const goTrack = (orderId, kind) => {
    if (!orderId) { navigate('/orders'); return; }
    setSent({ to: `/order/track/${orderId}`, kind });
  };
  const sentRef = useRef(null);
  sentRef.current = sent;
  const finishSent = () => { const cur = sentRef.current; if (cur) navigate(cur.to, { replace: true }); };
  const sentOverlay = sent ? <OrderSentOverlay kind={sent.kind} onDone={finishSent} /> : null;

  useEffect(() => {
    let cancelled = false;

    /*
     * BARCHA kutilayotgan to'lovlar tekshiriladi, bittasi emas.
     *
     * Mijoz to'lovni boshlab, to'lamasdan qaytib, yana boshlashi
     * mumkin — o'shanda ikkita 'awaiting_payment' buyurtma bo'ladi.
     * Ilgari faqat oxirgisi saqlanardi va birinchisi "ko'rinmas"
     * bo'lib qolardi: mijoz o'sha eski havola orqali to'lasa,
     * ilova buni sezmasdi va savat tozalanmasdi.
     *
     * Endi: agar ULARDAN BIRORTASI to'langan bo'lsa, savat
     * tozalanadi va kuzatuv sahifasiga o'tiladi.
     */
    async function check() {
      const pendings = getPendingPayments();
      if (!pendings.length) { if (!cancelled) setPendingCheck(null); return; }

      if (!cancelled) setPendingCheck('checking');
      try {
        const orders = await Promise.all(
          pendings.map((p) =>
            api.getOrder(p.orderId)
              .then((o) => ({ pending: p, order: o }))
              .catch(() => null)),
        );
        if (cancelled) return;

        const known = orders.filter(Boolean);
        if (!known.length) {
          // Hech biriga javob kelmadi — tarmoq muammosi.
          // Yozuvlar SAQLANADI, keyingi tekshiruvda qayta urinamiz.
          setPendingCheck(null);
          return;
        }

        // Bekor bo'lganlarni ro'yxatdan chiqaramiz
        known
          .filter(({ order }) => order.status === 'cancelled')
          .forEach(({ pending }) => clearPendingPayment(pending.orderId));

        const paid = known.find(({ order }) =>
          order.isPaid || (order.status !== 'awaiting_payment' && order.status !== 'cancelled'));

        if (paid) {
          /*
           * PUL YECHILDI — endi va FAQAT endi savat tozalanadi
           * va buyurtma faol qilinadi. loadActive() serverdan
           * HAQIQIY holatni oladi (Order.status), ya'ni
           * "Qabul qilindi" endi rost gap — restoran buyurtmani
           * chindan ham ko'rmoqda.
           *
           * Qolgan to'lanmagan yozuvlar ham tozalanadi: savat
           * allaqachon bo'shagani uchun ular endi ma'nosiz.
           */
          clearPendingPayment();
          useCart.getState().clear();
          clearCheckoutKey(); // to'lov yakunlandi — keyingi savat yangi key oladi
          resetNotes(); // izoh qoralamalari ham tozalanadi
          await useOrders.getState().loadActive();
          if (!cancelled) {
            setPendingCheck(null);
            setPayOrder(null);   // to'lov oynasi yopiladi — o'tish oynasi ko'rinsin
            setCheckout(null);
            // Karta to'lovi TASDIQLANDI (isPaid) — endi kuzatuv sahifasiga yumshoq o'tkazamiz
            goTrack(paid.pending.orderId, 'paid');
          }
          return;
        }

        // Hali hech biri to'lanmagan — mijoz to'lamagan yoki
        // Click sahifasini yopib yuborgan. Savat TEGILMAYDI.
        const waiting = known.find(({ order }) => order.status === 'awaiting_payment');
        setPendingCheck(waiting
          ? { unpaid: true, orderId: waiting.pending.orderId, provider: waiting.pending.provider }
          : null);
      } catch {
        // Kutilmagan xato — keyingi tekshiruvda qayta urinamiz,
        // hozircha jim turamiz (savat baribir tegilmagan).
        if (!cancelled) setPendingCheck(null);
      }
    }

    check();

    const onVisible = () => {
      if (document.visibilityState === 'visible') check();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', check);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', check);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Eski to'lanmagan buyurtma uchun to'lov oynasini qayta ochish.
   * Tizimni (Click/Paynet) mijoz shu oynada qayta tanlaydi — server 'cash' uchun havola bermaydi,
   * shuning uchun bu yerda oxirgi tanlov (lastPaymentMethod) ishlatilmaydi.
   */
  const retryPendingPayment = () => {
    if (!pendingCheck?.orderId || retrying) return;
    haptic();
    setPayOrder({ orderId: pendingCheck.orderId, amount: null, method: pendingCheck.provider === 'payme' ? 'payme' : 'click' });
  };

  /*
   * Eski to'lovdan voz kechish — savat allaqachon saqlangan,
   * mijoz darhol yangi buyurtma bera oladi. Serverdagi eski
   * 'awaiting_payment' yozuv shunchaki "osilib" qoladi — hech
   * qachon hech kimga ko'rinmaydi va hech qanday pul harakati
   * bo'lmagani uchun zarari yo'q.
   */
  const dismissPendingPayment = () => {
    haptic();
    clearPendingPayment(pendingCheck?.orderId);
    setPendingCheck(null);
  };

  // Guruhlar memolanadi — restaurantGroups() har chaqirilganda
  // YANGI massiv qaytaradi, memosiz pastdagi useMemo'lar
  // cheksiz qayta hisoblanardi.
  const groups = useMemo(() => restaurantGroups(), [items, restaurantGroups]);
  // Savatdan olib tashlangan restoranning izohi o'chadi (savat bo'sh bo'lsa tegilmaydi — yuklanish payti xavfsiz)
  const cartRestIds = groups.map((g) => String(g.restaurant.id)).sort().join(',');
  useEffect(() => {
    if (!cartRestIds) return;
    const keep = new Set(cartRestIds.split(','));
    setNotes((prev) => {
      const next = Object.fromEntries(Object.entries(prev).filter(([id]) => keep.has(id)));
      return Object.keys(next).length === Object.keys(prev).length ? prev : next;
    });
  }, [cartRestIds]);

  /*
   * Yetkazish xizmati mavjudmi — serverdan JONLI tekshiriladi.
   *
   * Savatdagi `dish` obyektida bu ma'lumot bo'lmasligi mumkin
   * (eski localStorage yozuvi), shuning uchun restoranlar
   * ro'yxatidan olamiz. Savatdagi restoranlardan HECH BO'LMASA
   * BITTASIDA yetkazish o'chirilgan bo'lsa — butun buyurtmani
   * yetkazib bo'lmaydi (bitta kuryer hammasini olib keladi).
   */
  const { data: allRestaurants = [] } = useRestaurants();
  const deliveryOff = useMemo(() => {
    if (!allRestaurants.length) return null;   // hali yuklanmagan — cheklamaymiz
    const blocked = groups
      .map((g) => allRestaurants.find((r) => String(r.id || r._id) === String(g.restaurant.id)))
      .filter((r) => r && r.deliveryEnabled === false);
    return blocked.length ? blocked : null;
  }, [groups, allRestaurants]);

  const [paying, setPaying] = useState(false);

  /*
   * Tayyor to'lov havolasi. Mavjud bo'lsa "To'lovga o'tish"
   * oynasi ko'rsatiladi — havola mijozning o'z bosishi bilan
   * ochilishi uchun (izohga qarang: openPaymentUrl).
   */
  // Yagona to'lov oynasi (Click / Payme / Paynet): { orderId, amount } — null bo'lsa yopiq
  const [payOrder, setPayOrder] = useState(null);

  // "Davom ettirish" bosilganda havola olinmoqda
  const [retrying, setRetrying] = useState(false);
  const [showAddressSheet, setShowAddressSheet] = useState(false);
  const [showAddressFlow, setShowAddressFlow] = useState(false);
  const [showOnceSheet, setShowOnceSheet] = useState(false);

  // Yetkazish turi va vaqt
  const [fulfillment, setFulfillment] = useState('delivery'); // 'delivery' | 'pickup'
  const [timingMode, setTimingMode] = useState('asap');       // 'asap' | 'scheduled'
  const [scheduledFor, setScheduledFor] = useState(null);
  const isPickup = fulfillment === 'pickup';

  /*
   * Yetkazish o'chirilgan bo'lsa — avtomatik "O'zim olib
   * ketaman"ga o'tkazamiz. Foydalanuvchi tanlab qo'ygan bo'lsa
   * ham: aks holda tugma bosib bo'lmaydigan holatda qolib,
   * "nega buyurtma bermayapti" degan chalkashlik bo'lardi.
   */
  useEffect(() => {
    if (deliveryOff && fulfillment === 'delivery') {
      setFulfillment('pickup');
    }
  }, [deliveryOff, fulfillment]);
  const [showPhoneEdit, setShowPhoneEdit] = useState(false);
  useModalBackClose(showPhoneEdit, () => setShowPhoneEdit(false));
  const [phoneDraft, setPhoneDraft] = useState(user.phone ?? '');
  const [paymentMethod, setPaymentMethod] = useState(lastPaymentMethod);

  /*
   * ═══ TO'LOV PROVAYDERLARI — DINAMIK RO'YXAT ═══
   *
   * ILGARI: faqat {payme, click} — ikkita nom KODGA QATTIQ
   * YOZILGAN edi. Paynet qo'shilganda bu yerni ham, pastdagi
   * tanlash tugmalarini ham qo'lda o'zgartirish kerak bo'lardi.
   *
   * ENDI: server /payments/status.available orqali QANDAY
   * provayder ulangan bo'lsa, o'shani qaytaradi — registry
   * pattern (server: services/providers/index.js). Yangi
   * shlyuz (Paynet, keyinroq boshqasi) qo'shilsa, u FAQAT
   * serverda konfiguratsiya qilinishi bilan mijozga avtomatik
   * chiqadi — bu faylni o'zgartirish shart emas.
   */
  const [providers, setProviders] = useState([]);
  const [providersLoaded, setProvidersLoaded] = useState(false);
  const onlineAvailable = providers.length > 0;

  // Karta tanlanganda: birinchi mavjud provayder tanlanadi.
  // Faqat BITTA provayder bo'lsa mijoz ortiqcha tanlov
  // ko'rmaydi — to'g'ridan-to'g'ri o'shanga o'tadi.
  const pickCardProvider = () => {
    if (!CARD_PAYMENT_ENABLED || !cardAllowed) return;   // vaqtincha o'chirilgan (config/features.js yoki admin)
    haptic();
    if (providers.length > 0) setPaymentMethod(providers[0].name);
  };

  /*
   * ═══ NAQD QABUL QILINADIMI ═══
   *
   * Restoran naqdni o'chirgan bo'lsa, mijoz faqat karta orqali
   * to'lay oladi. Savatda bir necha restoran bo'lsa — ulardan
   * BITTASI ham naqdni o'chirgan bo'lsa, naqd ko'rsatilmaydi
   * (aks holda buyurtmaning bir qismi serverda rad etilardi).
   */
  /*
   * XATO TUZATILDI: qiymat savatdagi NUSXADAN o'qilardi. Savatga
   * taom restoran sozlamasi o'zgarishidan OLDIN solingan bo'lsa,
   * nusxada eski qiymat turardi (yoki maydon umuman yo'q edi) —
   * natijada admin naqdni o'chirgan bo'lsa ham mijozda "Naqd"
   * tugmasi aktiv qolaverardi.
   *
   * Endi avval JONLI ma'lumot (`freshRest` — serverdan olinadi),
   * u hali kelmagan bo'lsa nusxa ishlatiladi.
   */
  const [freshRest, setFreshRest] = useState({});
  const [restReload, setRestReload] = useState(0);

  const cashAllowed = groups.every((g) => {
    const live = freshRest[g.restaurant.id];
    const value = live?.cashEnabled ?? g.restaurant?.cashEnabled;
    return value !== false;
  });
  // Admin «faqat naqd» qilgan restoran savatda bo'lsa — karta yopiq (server ham rad etadi: CARD_DISABLED)
  const cardAllowed = groups.every((g) => {
    const live = freshRest[g.restaurant.id];
    return (live?.cardEnabled ?? g.restaurant?.cardEnabled) !== false;
  });

  /*
   * Admin naqd to'lovni o'chirgan mijoz (buyurtmadan voz kechgan): "Naqd" qulflangan,
   * karta oldindan tanlanadi, "Naqd" bosilsa sababi ko'rsatiladi. Server ham tekshiradi.
   */
  const cashBlock = user?.cashDisabled?.active ? user.cashDisabled : null;
  const [cashLockedOpen, setCashLockedOpen] = useState(false);
  useEffect(() => {
    if (cashBlock && cardAllowed && paymentMethod === 'cash' && providers.length) setPaymentMethod(providers[0].name);
  }, [cashBlock, cardAllowed, paymentMethod, providers]);

  // Ikkala usul ham yopiq: restoranlar turlicha qabul qiladi yoki mijozga naqd o'chirilgan, restoran esa faqat naqd
  const noPayment = !cardAllowed && (!cashAllowed || Boolean(cashBlock));
  const noPaymentText = cashBlock ? t('payNoneForYou') : t('payConflict');

  // Naqdmi yoki karta orqalimi
  const isCard = providers.some((p) => p.name === paymentMethod);

  /*
   * ═══ TANLANGAN PROVAYDERNI HAQIQAT BILAN SOLISHTIRISH ═══
   *
   * MUAMMO (real qurilmada kuzatilgan): mijoz "Karta orqali"
   * tanlagan bo'lsa ham serverdan "payme hali ulanmagan" xatosi
   * kelardi, garchi Click ulangan bo'lsa ham.
   *
   * SABAB: paymentMethod boshlang'ich qiymati saqlangan
   * lastPaymentMethod dan olinadi (store'dagi eski standart —
   * 'payme'). U MAVJUD provayderlar bilan hech qachon
   * solishtirilmasdi. Natijada:
   *   • /payments/status faqat Click qaytaradi
   *   • paymentMethod esa 'payme' bo'lib qolaveradi
   *   • mijoz "Karta orqali" bosganda providers hali yuklanmagan
   *     bo'lsa, pickCardProvider hech narsa o'zgartirmaydi
   *   • buyurtma 'payme' bilan yuboriladi -> 503
   *
   * YECHIM: provayderlar ro'yxati kelishi bilan tanlovni
   * tekshiramiz. Saqlangan provayder endi mavjud bo'lmasa —
   * birinchi ishlaydiganiga o'tkazamiz, umuman bo'lmasa naqdga.
   * Shu bilan eski saqlangan qiymat hech qachon serverga
   * yetib bormaydi.
   */
  useEffect(() => {
    if (!providers.length) return;
    if (paymentMethod === 'cash') return;
    /*
     * Karta: aniq tizim endi savatda EMAS, to'lov oynasida tanlanadi (PaymentPickerSheet).
     * Shuning uchun karta tanlanganda qiymat har doim birinchi tizim (Click) — eski saqlangan
     * 'paynet' qolib ketsa, bir nechta restoranli buyurtmani server rad etardi va mijoz
     * savatdan uni o'zgartira olmasdi.
     */
    if (paymentMethod === providers[0].name) return;
    setPaymentMethod(providers[0].name);
  }, [providers, paymentMethod]);

  /*
   * Provayderlar yuklandi, lekin BIRORTASI ham ulanmagan —
   * karta tanlab qo'yilgan bo'lsa naqdga qaytaramiz. Aks holda
   * mijoz o'chirilgan tugma bilan qamalib qolardi.
   */
  useEffect(() => {
    /*
     * Restoran naqdni o'chirgan va mijoz naqdda turgan bo'lsa —
     * kartaga o'tkazamiz (savat oldin ochilgan bo'lishi mumkin).
     */
    if (!cashAllowed && cardAllowed && paymentMethod === 'cash' && providers.length) {
      setPaymentMethod(providers[0].name);
      return;
    }
    if (!cardAllowed && paymentMethod !== 'cash') {
      setPaymentMethod('cash');
      return;
    }

    if (providersLoaded && !providers.length && paymentMethod !== 'cash') {
      setPaymentMethod('cash');
    }
  }, [providersLoaded, providers.length, paymentMethod, cashAllowed, cardAllowed]);

  /*
   * ILGARI xato jimgina yutilardi (.catch(() => {})). Natijada
   * so'rov yiqilsa `providers` bo'sh qolib, "Karta orqali"
   * tugmasi UMUMAN KO'RINMASDI — mijoz karta bilan to'lay
   * olmasdi va sababini ham bilmasdi.
   *
   * Endi bir marta qayta urinamiz (tarmoq uzilishi ko'pincha
   * bir martalik), keyin ham bo'lmasa holatni belgilab qo'yamiz —
   * mijozga "to'lov tizimiga ulanib bo'lmadi" deb ko'rsatiladi.
   */
  const [providersFailed, setProvidersFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const load = (retry = true) => api.getPaymentStatus()
      .then((st) => {
        if (cancelled) return;
        setProviders(CARD_PAYMENT_ENABLED ? filterCardProviders(st?.available) : []);
        setProvidersFailed(false);
        setProvidersLoaded(true);
      })
      .catch(() => {
        if (cancelled) return;
        if (retry) { setTimeout(() => load(false), 2000); return; }
        setProvidersFailed(true);
        setProvidersLoaded(true);
      });

    load();
    return () => { cancelled = true; };
  }, []);

  /*
   * ═══ SAQLANGAN KARTALAR OLIB TASHLANDI ═══
   *
   * Ilgari shu yerda "saqlangan karta"larni yuklab, to'lov
   * oldidan mijozga tanlatib qo'yardi. Tekshirib chiqilganda:
   * tanlangan kartaning HAQIQIY to'lovga HECH QANDAY ta'siri
   * yo'q edi — Click/Paynet baribir o'z sahifasiga
   * yo'naltiradi va mijoz kartani O'SHA yerda (qayta) tanlaydi.
   *
   * Backend tomonda haqiqiy Click karta-token API'si
   * (services/clickCardToken.js — SMS orqali bog'lash, hatto
   * to'lash funksiyasi ham) bor, lekin mijoz uni HECH QACHON
   * chaqirmagan — ya'ni "tanlangan karta" faqat ko'rinishda
   * turardi, funksiyasi yo'q edi. Bu chalg'ituvchi bo'lgani
   * uchun olib tashlandi (backend API tegilmadi — kelajakda
   * to'g'ri ulash mumkin).
   */
  /*
   * Promokod va bonus balansi (CheckoutRewards). Admin yoqmaguncha ko'rinmaydi va 0 bo'lib qoladi.
   * Bu faqat OLDINDAN ko'rsatish — serverga kod va bonus summasi ketadi, chegirmani server hisoblaydi.
   */
  const [reward, setReward] = useState({ promo: null, bonus: 0 });

  /*
   * ═══ RESTORAN SHARTLARINI YANGILAB OLAMIZ ═══
   *
   * MUAMMO: savat restoran ma'lumotini taom qo'shilgan
   * paytdagi NUSXADAN oladi (cart store'dagi meta) va uni
   * hech qachon yangilamaydi. Bundan ikki xil xato chiqadi:
   *
   *   1) Savatda eski taom yotgan bo'lsa va o'shandan beri
   *      yangi maydon qo'shilgan bo'lsa (masalan olib ketish
   *      chegirmasi) — u nusxada YO'Q va hisobga kirmaydi.
   *      Mijoz uchun bu "chegirma ishlamayapti" bo'lib ko'rinadi.
   *
   *   2) Restoran shartni o'zgartirsa (chegirma, yetkazish
   *      haqi, minimal summa) savatdagi eski qiymat qoladi va
   *      mijoz ko'rgan summa server hisoblaganidan farq qiladi.
   *
   * Server baribir hammasini QAYTA hisoblaydi va u haqiqat
   * manbai. Shuning uchun mijozga ham aynan o'sha shartlarni
   * ko'rsatishimiz kerak.
   */
  useEffect(() => {
    const ids = [...new Set(groups.map((g) => g.restaurant.id))];
    if (ids.length === 0) return;

    let alive = true;
    Promise.all(
      ids.map((id) => api.getRestaurant(id).catch(() => null)),
    ).then((list) => {
      if (!alive) return;
      const map = {};
      list.forEach((r) => { if (r?._id) map[String(r._id)] = r; });
      setFreshRest(map);
    });

    return () => { alive = false; };
    // Restoranlar to'plami o'zgargandagina qayta so'raymiz —
    // taom sonini o'zgartirish so'rov yubormasin
  }, [groups.map((g) => g.restaurant.id).sort().join(','), restReload]);

  /*
   * Manzil tasdiqlash xaritasi uchun restoranlarning HAQIQIY koordinatalari (serverdan: freshRest, zaxira —
   * restoranlar ro'yxati). Koordinatasi yo'q restoran xaritaga chiqmaydi (taxminiy nuqta qo'yilmaydi).
   */
  const mapRestaurants = useMemo(() => groups.map((g) => {
    const r = freshRest[g.restaurant.id] || allRestaurants.find((x) => String(x.id || x._id) === String(g.restaurant.id));
    const lat = Number(r?.lat); const lng = Number(r?.lng);
    return Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0)
      ? { id: g.restaurant.id, name: r.name || g.restaurant.name, lat, lng } : null;
  }).filter(Boolean), [groups, freshRest, allRestaurants]);

  // ===== HISOB-KITOB =====
  // Har restoran uchun alohida: yetkazish, xizmat haqi, minimal summa.
  // Mantiq serverdagi bilan bir xil (lib/pricing.js ↔ orderPricing.js)
  const basePricing = useMemo(() => {
    const perRestaurant = groups.map((g) => {
      const sub = g.subtotal ?? g.items.reduce((s, it) => s + it.unitPrice * it.quantity, 0);

      /*
       * Jonli ma'lumot USTUN, nusxa esa zaxira: so'rov hali
       * kelmagan yoki tarmoq yiqilgan bo'lsa ham savat
       * ishlayveradi, faqat eski shartlar bilan.
       */
      const live = freshRest[g.restaurant.id];
      const rest = live ? { ...g.restaurant, ...live } : g.restaurant;
      /*
       * Yaqin manzil minimalkasi (admin qoidasi): shu manzil uchun haqiqiy minimalka server quote'ida.
       * Restoranda bunday taklif bor va quote hali kelmagan bo'lsa — "yana X qo'shing" ogohlantirishi
       * bir lahzaga noto'g'ri chiqmasin: natija kelguncha kutamiz (tugma ham shu vaqt o'chiq).
       */
      const q = quotes[rest.id] || null;
      const minPending = !isPickup && !q && quoteLoading && Boolean(rest.nearMinOrder);
      const nearMin = !isPickup && q?.nearMinOrder ? q.nearMinOrder : null;
      return {
        restaurant: rest,
        subtotal: sub,
        /*
         * Server hisobi USTUN — u masofani aniq biladi va
         * kilometr rejimida narxni shunga qarab hisoblaydi.
         * Server javobi yo'q bo'lsa mahalliy taxmin ko'rsatiladi
         * (server bergan masofa bo'lsa, u ham hisobga olinadi).
         */
        deliveryFee: quotes[rest.id]?.deliveryAvailable
          ? quotes[rest.id].deliveryPrice
          : calcDeliveryFee(sub, rest, isPickup, quotes[rest.id]?.distanceKm ?? null),
        quote: quotes[rest.id] || null,
        serviceFee: calcServiceFee(sub, rest),
        pickupDiscount: calcPickupDiscount(sub, rest, isPickup),
        minCheck: minPending ? { ok: true, missing: 0, min: 0 } : checkMinOrder(sub, minOrderRestaurant(rest, q), isPickup),
        minPending,
        nearMin: nearMin && sub < (Number(nearMin.baseMinOrderAmount) || 0) ? nearMin : null,   // faqat qoida haqiqatan yordam berganda ko'rsatiladi
        freeGap: freeDeliveryGap(sub, rest, isPickup),
      };
    });

    const subtotal = perRestaurant.reduce((s, r) => s + r.subtotal, 0);
    const deliveryFee = perRestaurant.reduce((s, r) => s + r.deliveryFee, 0);
    const serviceFee = perRestaurant.reduce((s, r) => s + r.serviceFee, 0);
    const pickupDiscount = perRestaurant.reduce((s, r) => s + r.pickupDiscount, 0);

    // Minimal summaga yetmagan restoranlar
    const blocked = perRestaurant.filter((r) => !r.minCheck.ok);

    // Yopiq restoranlar. Belgilangan vaqtga buyurtmada
    // tekshirilmaydi — mijoz ochilish vaqtiga rejalashtiradi.
    const closed = timingMode === 'scheduled'
      ? []
      : perRestaurant.filter((r) => !isOpenNow(r.restaurant));

    // Yetkazish radiusidan tashqarida qolganlar.
    // Server quote'ida deliveryAvailable=false bo'lsa — shu manzilga
    // yetkazib bo'lmaydi. Olib ketishda tekshirilmaydi.
    const outOfRange = isPickup
      ? []
      : perRestaurant.filter((r) => r.quote && r.quote.deliveryAvailable === false);

    return {
      perRestaurant,
      subtotal,
      deliveryFee,
      serviceFee,
      pickupDiscount,
      orderSum: subtotal + deliveryFee + serviceFee - pickupDiscount,
      blocked,
      closed,
      outOfRange,
      canOrder: blocked.length === 0 && closed.length === 0
        && outOfRange.length === 0 && !perRestaurant.some((r) => r.minPending),
    };
  }, [groups, isPickup, timingMode, quotes, freshRest, quoteLoading]);

  // LokmaGo sovg'a-bonusi va TEKIN YETKAZISH aksiyasi: server hisoblaydi (POST /gift-bonus/quote), mijoz ko'radi
  const giftQuote = useGiftQuote(basePricing.perRestaurant, isPickup, paymentMethod);
  /*
   * Tekin yetkazish aksiyasi qo'llangan restoranlarda yetkazish 0 ko'rsatiladi (yakuniy qaror — buyurtma
   * yaratilganda serverda). Server eski bo'lsa javobda `freeDelivery` yo'q → narxlar o'zgarmaydi.
   */
  const pricing = useMemo(() => applyFreeDeliveryPromo(basePricing, giftQuote, isPickup), [basePricing, giftQuote, isPickup]);

  // Bepul yetkazishgacha qolgan eng kichik summa
  // Taksida yetkaziladigan restoranlar: server javobi (quote) USTUN; u kelguncha katalogdagi `viaTaxi` belgisi
  const taxiRests = pricing.perRestaurant.filter((g) => (g.quote ? g.quote.viaTaxi === true : g.restaurant?.viaTaxi === true));
  const gapToFree = useMemo(() => {
    const gaps = pricing.perRestaurant
      .map((r) => r.freeGap)
      .filter((g) => g !== null && g > 0);
    return gaps.length ? Math.min(...gaps) : 0;
  }, [pricing]);

  const giftItems = useMemo(
    () => Object.values(giftQuote).flatMap((q) => q.gifts || []),
    [giftQuote],
  );

  const effectiveDeliveryFee = pricing.deliveryFee;
  const orderSum = pricing.orderSum;

  // Tayyorlash/yetkazish vaqtini hisoblaymiz
  const prepMinutes = groups.length
    ? Math.max(...groups.map((g) => g.restaurant.prepMinutes ?? 20))
    : 20;
  const deliveryMinutes = groups.length
    ? Math.max(...groups.map((g) => g.restaurant.deliveryMax ?? 40))
    : 40;

  const fmtClock = (d) => d.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit', hour12: false });
  const readyTimeLabel = fmtClock(new Date(Date.now() + prepMinutes * 60_000));
  const etaLabel = fmtClock(new Date(Date.now() + deliveryMinutes * 60_000));
  // "taxminan 20–35 daqiqa": eng sekin restoran bo'yicha (etaLabel bilan bir xil mantiq)
  const etaHi = deliveryMinutes;
  const etaLo = Math.min(
    groups.length ? Math.max(...groups.map((g) => g.restaurant.deliveryMin ?? 25)) : 25,
    etaHi,
  );

  // Belgilangan vaqt uchun slotlar (30 daqiqalik oraliq, 8 soatgacha)
  const timeSlots = useMemo(() => {
    const slots = [];
    const start = new Date(Date.now() + (isPickup ? prepMinutes : deliveryMinutes) * 60_000);
    // Keyingi yarim soatlikka yaxlitlaymiz
    start.setMinutes(start.getMinutes() > 30 ? 60 : 30, 0, 0);
    for (let i = 0; i < 16; i++) {
      const d = new Date(start.getTime() + i * 30 * 60_000);
      slots.push({ value: d.toISOString(), label: fmtClock(d) });
    }
    return slots;
  }, [isPickup, prepMinutes, deliveryMinutes]);
  // Yetkazish vaqti (barcha restoranlar ичida eng kengi)
  const etaText = (() => {
    if (groups.length === 0) return '';
    const min = Math.min(...groups.map((g) => g.restaurant.deliveryMin ?? 25));
    const max = Math.max(...groups.map((g) => g.restaurant.deliveryMax ?? 40));
    return `${min}–${max} daq`;
  })();

  // Savatni tozalash (tasdiq bilan)
  const confirmClear = () => {
    haptic();
    if (window.confirm(t('clearCartConfirm'))) {
      useCart.getState().clear();
      clearCheckoutKey(); // savat bo'shadi — keyingi savat yangi key oladi
      resetNotes(); // izoh qoralamalari ham tozalanadi
    }
  };

  /*
   * ═══ PROMOKOD VA BONUS (LokmaGo hisobidan) ═══
   * Server endi ikkalasini ham moliyaviy snapshot'ga kiritadi (finance.lokmaPromoAmount / lokmaBonusAmount) va
   * mijoz AYNAN shu summani to'laydi. Bu yerdagi raqam — oldindan ko'rsatish (faqat taomlar summasiga, yetkazish
   * va xizmat haqi alohida). Admin o'chirgan bo'lsa ikkalasi 0 — summa avvalgidek.
   */
  const rewardFood = Math.max(0, (pricing.subtotal || 0) - (pricing.pickupDiscount || 0));
  const promoApplied = reward.promo ? Math.min(reward.promo.discount || 0, rewardFood) : 0;
  const bonusApplied = Math.max(0, Math.min(reward.bonus || 0, rewardFood - promoApplied));
  const total = Math.max(0, orderSum - promoApplied - bonusApplied);
  const savedAddress = user.addresses.find((a) => a.id === user.defaultAddressId) ?? user.addresses[0];
  /*
   * YETKAZISH MANZILI: bir martalik "Hozirgi joyim" tanlangan bo'lsa — o'sha (faqat shu buyurtma uchun), aks holda saqlangan manzil.
   * Quyidagi hamma narsa (narx, blok, yuborish) shu manzil bilan ishlaydi. Bir martalik manzil `user.addresses` ga
   * HECH QACHON qo'shilmaydi va saqlangan-manzil funksiyalariga (update/setDefault/add) berilmaydi.
   */
  const selectedAddress = oneTimeAddress ?? savedAddress;
  /*
   * Tanlangan manzilda xarita nuqtasi (lat/lng) yo'qmi — faqat yetkazishda.
   * Manzil maydoni shu bilan ogohlantirish ko'rsatadi va buyurtma
   * bosilganda (handlePlaceOrder / confirmAndSubmit) yo'l berilmaydi.
   */
  const needsPoint = !isPickup && Boolean(selectedAddress) && !hasValidCoords(selectedAddress);


  /*
   * ═══ SAVAT IMZOSI ═══
   *
   * XATO TUZATILDI: narx so'rovi faqat `groups.length` o'zgarganda
   * qayta yuborilardi — ya'ni RESTORANLAR SONI o'zgarganda.
   * Mijoz savatga yana bitta tort qo'shsa yoki sonini oshirsa,
   * summa o'zgarsa ham so'rov qayta ketmasdi va server bepul
   * yetkazish chegarasini eski summa bo'yicha hisoblab turardi.
   * Faqat sahifani yangilaganda to'g'rilanardi.
   *
   * Imzoda restoran va uning summasi bor — summa o'zgarishi
   * bilan so'rov qayta yuboriladi.
   */
  const cartSignature = groups
    .map((g) => `${g.restaurant.id}:${g.subtotal ?? 0}`)
    .join('|');
  // Narx so'rovi shu kalit uchun (bo'sh = so'rov yo'q: olib ketish yoki nuqtasiz manzil)
  const quoteKey = isPickup || !hasValidCoords(selectedAddress)
    ? ''
    : `${Number(selectedAddress.lat)},${Number(selectedAddress.lng)}|${cartSignature}`;

  /*
   * Tasdiqlash oynasining 2-qadami (manzil) nima uchun "Ha, shu manzilga"
   * ni bloklashi kerakligi:
   *   no_point     — manzilda xarita nuqtasi yo'q;
   *   calculating  — narx hali SHU manzil uchun hisoblanmagan (manzil
   *                  almashtirilgan zahoti eski narx bilan yuborilmasin);
   *   out_of_range — server: bu manzilga yetkazib bo'lmaydi.
   * null — davom etish mumkin.
   */
  const addressBlock = (() => {
    if (isPickup || !selectedAddress) return null;
    if (!hasValidCoords(selectedAddress)) return { kind: 'no_point' };
    if (quoteLoading || quotesKey !== quoteKey) return { kind: 'calculating' };
    if (pricing.outOfRange.length) {
      return { kind: 'out_of_range', message: pricing.outOfRange[0]?.quote?.reason || '' };
    }
    return null;
  })();

  const liveTick = useDeliveryTick();
  const liveTickRef = useRef(liveTick);
  // Manzil yoki savat o'zgarganda yetkazish narxi serverdan
  // qayta so'raladi (masofaga qarab hisoblanadi).
  useEffect(() => {
    if (isPickup || !selectedAddress?.lat || !selectedAddress?.lng) {
      setQuotes({});
      setQuotesKey('');
      return;
    }
    const keyForThisRequest = quoteKey;
    // Jonli o'zgarish (kuryer smenasi/narx) — jimgina yangilanadi: «hisoblanmoqda» holati va tugmalar qotmaydi, eski narx yangisi kelguncha turadi
    const silent = liveTickRef.current !== liveTick;
    liveTickRef.current = liveTick;

    const ids = groups.map((g) => g.restaurant.id).filter(Boolean);
    if (!ids.length) return;

    let cancelled = false;
    if (!silent) setQuoteLoading(true);
    Promise.all(
      ids.map((id) =>
        api.getDeliveryQuote(
          id, selectedAddress.lat, selectedAddress.lng,
          // Bepul yetkazish chegarasi server tomonda qo'llanishi uchun
          groups.find((g) => g.restaurant.id === id)?.subtotal || 0,
        )
          .then((q) => [id, q])
          .catch(() => [id, null]),
      ),
    )
      .then((pairs) => {
        if (cancelled) return;
        const fresh = Object.fromEntries(pairs.filter(([, q]) => q));
        setQuotes((prev) => (silent ? { ...prev, ...fresh } : fresh));       // jim yangilashda tarmoq xatosi eski narxni o'chirmasin
        setQuotesKey(keyForThisRequest);
      })
      .finally(() => { if (!cancelled) setQuoteLoading(false); });

    // Manzil tez o'zgarsa eski javob yangisini bosib ketmasin
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAddress?.lat, selectedAddress?.lng, isPickup, cartSignature, liveTick]);

  /*
   * ═══ TAKRORIY YUBORISHDAN QULF ═══
   * React holati darhol yangilanmaydi — tez ikki marta bosilsa
   * `paying` hali false bo'lib turib, ikkita buyurtma
   * yaratilishi mumkin edi. ref sinxron o'zgaradi, shuning
   * uchun ikkinchi bosish shu yerda to'xtaydi.
   *
   * DIQQAT — JOYLASHUVI MUHIM.
   * Bu qator pastdagi `if (items.length === 0) return` dan
   * KEYIN turgan edi va aynan shu React #300 xatosini
   * keltirib chiqargan: savat bo'shaganda komponent oldinroq
   * qaytadi, hook esa chaqirilmaydi. React chaqirilgan
   * hooklar sonini har renderda solishtiradi va farq
   * bo'lsa butun daraxtni yiqitadi.
   *
   * Qoida: BARCHA hooklar har qanday shartli return'dan
   * OLDIN chaqirilishi shart.
   */
  const submitLock = useRef(false);

  /*
   * ═══ TO'LOV USULINI ALMASHTIRISH ═══
   * Karta buyurtmasi yaratilgan, lekin to'lanmagan — mijoz naqd yoki boshqa tizimni tanladi. Avval eskisi serverda
   * BEKOR qilinadi (restoran uni ko'rmagan; to'langan bo'lsa server rad etadi), keyin yangisi yaratiladi.
   * Promokod/bonus va bir martalik manzil qaytariladi; yuborish React ularni qo'llagandan keyin bo'ladi.
   */
  const lastCheckoutRef = useRef(null);
  const confirmRef = useRef(null);
  const [resubmit, setResubmit] = useState(null);

  async function switchMethod({ provider }) {
    if (submitLock.current || !payOrder) return;
    submitLock.current = true;
    setPaying(true);
    const prev = lastCheckoutRef.current;
    const ids = prev?.ids?.length ? prev.ids : [payOrder.orderId];
    try {
      for (const id of ids) {
        try {
          await api.cancelOrder(id);
        } catch (e) {
          const current = await api.getOrder(id).catch(() => null);
          if (current?.status !== 'cancelled') throw e; // to'langan yoki aloqa yo'q — yangi buyurtma YARATILMAYDI
        }
      }
    } catch (e) {
      submitLock.current = false;
      setPaying(false);
      alert(e?.message || t('paymentConnectionFailed'));
      return;
    }
    clearPendingPayment(payOrder.orderId);
    clearCheckoutKey();
    if (prev) {
      setReward(prev.reward);
      if (prev.oneTime) setOneTime(prev.oneTime);
    }
    setPayOrder(null);
    submitLock.current = false;
    setResubmit({ provider });
  }

  useEffect(() => {
    if (!resubmit || payOrder || addressBlock?.kind === 'calculating') return;
    setResubmit(null);
    setPaying(false);
    confirmRef.current?.(resubmit);
  }, [resubmit, payOrder, addressBlock?.kind]);

  if (items.length === 0) {
    return (
      <div className="app-shell cart-empty">
        {sentOverlay}
        <Icon name="bag" size={48} color="var(--muted)" />
        <div className="cart-empty__title">{t('cartEmpty')}</div>
        <p className="cart-empty__hint">{t('cartEmptyHint')}</p>
        <button onClick={() => navigate('/')} className="btn-primary">{t('allRestaurants')}</button>
        {/*
          Savat bo'sh bo'lsa ham (masalan mijoz qo'lda
          tozalagan), eski to'lanmagan buyurtma bo'lishi mumkin —
          bu ma'lumot yo'qolib ketmasligi kerak.
        */}
        {pendingCheck?.unpaid && (
          <PendingPaymentNotice
            onRetry={retryPendingPayment}
            retrying={retrying}
            onDismiss={dismissPendingPayment}
          />
        )}
      </div>
    );
  }

  /*
   * Mijozga nima yetishmayotganini aytadi va uni SHU ZAHOTI to'g'ri
   * oynaga olib boradi (savatga qaytish shart emas):
   *   • boshqa nuqtali manzil bor — manzillar ro'yxati (1 bosishda tanlaydi);
   *   • yo'q — to'g'ridan-to'g'ri xaritadan qo'shish oqimi.
   * Xabar oynadan OLDIN ko'rsatiladi (oyna savatni yopib qo'yadi).
   */
  function openAddressFix() {
    const { panel } = deliveryAddressCheck({ isPickup, selectedAddress, addresses: user.addresses });
    if (panel === 'flow') setShowAddressFlow(true);
    else setShowAddressSheet(true);
  }

  function promptAddressPoint() {
    alert(t('addressPointMissingMsg'));
    openAddressFix();
  }

  /*
   * "To'lov summasi" bosilganda TARTIB: 1) KIRISH (ro'yxatdan o'tish), 2) manzil, 3) telefon, 4) obuna, 5) tasdiq.
   *
   * ILGARI avval manzil so'ralardi — yangi mijoz hech narsa bilmay turib xaritadan manzil tanlashga majbur bo'lardi,
   * keyin esa baribir kirish so'rardi. Endi mehmon AVVAL bir bosishda kiradi; serverda manzillari bor mijoz
   * (avval buyurtma bergan) manzil so'ralmasdan davom etadi, yo'q bo'lsa — SHUNDAN KEYIN so'raladi.
   *
   * Kirishdan keyin store (manzillar, telefon) yangilanadi, lekin bu funksiyaning yopilgan `selectedAddress` va h.k.
   * eski qiymatlarda qoladi — shuning uchun kirish tugagach funksiya YANGI holat bilan QAYTA chaqiriladi
   * (placeOrderRef: har renderda eng so'nggi versiya).
   */
  async function handlePlaceOrder() {
    if (!getAuthToken()) {
      setPendingIntent({ type: 'order', returnPath: '/cart' });
      const authed = await ensureAuth({ reason: 'order' });
      if (!authed) { clearPendingIntent(); return; }
      setTimeout(() => placeOrderRef.current?.(), 150); // React yangi holatni (manzil/telefon) chizib bo'lsin
      return;
    }
    // Manzil faqat yetkazishda majburiy
    if (!isPickup && !selectedAddress) { setShowAddressSheet(true); return; }
    /*
     * YETKAZISHDA XARITA NUQTASI MAJBURIY: manzil matni bor, lekin
     * lat/lng yo'q bo'lsa (masalan Profil'dagi matnli forma orqali
     * saqlangan) buyurtma berilmaydi — aks holda kuryerga nuqta
     * yetib bormaydi va per-km yetkazish narxi 0 bo'lib qoladi.
     * placeOrder'ga UMUMAN kirmaymiz. Olib ketishda talab qilinmaydi.
     */
    if (!isPickup && !hasValidCoords(selectedAddress)) { promptAddressPoint(); return; }
    if (!user.phone) { setPhoneDraft(''); setShowPhoneEdit(true); return; }
    // Belgilangan vaqt tanlanmagan bo'lsa — birinchi slotni olamiz
    if (timingMode === 'scheduled' && !scheduledFor && timeSlots.length) {
      setScheduledFor(timeSlots[0].value);
    }

    /*
     * PHASE 3: auth/obuna faqat SHU YERDA, YAKUNIY qadam sifatida
     * tekshiriladi — manzil/telefon YUQORIDA ALLAQACHON hal
     * qilingan (ular guest holatida ham local ishlaydi, audit
     * tasdiqlagan). Guest foydalanuvchi savatga taom qo'sha oladi,
     * manzil/telefon kirita oladi — faqat ENDI, "Buyurtma berish"
     * bosilganda, agar hali autentifikatsiya qilinmagan bo'lsa,
     * AuthGateModal ochiladi.
     *
     * pendingIntent — faqat KUTILMAGAN reload/remount fallback
     * signali (pendingIntent.js spetsifikatsiyasi, 24-band). Normal
     * holatda (modal joyida ochiladi, komponent unmount bo'lmaydi)
     * bu deyarli hech qachon o'qilmaydi — faqat yozib qo'yiladi va
     * muvaffaqiyatli/bekor qilingan holatda darhol tozalanadi.
     */
    setPendingIntent({ type: 'order', returnPath: '/cart' });

    const authed = await ensureAuth();
    if (!authed) { clearPendingIntent(); return; }

    const subscribed = await ensureSubscription();
    if (!subscribed) { clearPendingIntent(); return; }

    /*
     * Bu yerda to'g'ridan-to'g'ri yubormaymiz: yetkazishda avval manzil tasdiqlanadi, keyin to'lov usuli tanlanadi.
     * Haqiqiy yuborish confirmAndSubmit() da — mijoz to'lov oynasidagi tugmani bosgandan keyin.
     */
    setCheckout(isPickup ? 'pay' : 'address');
  }

  confirmRef.current = confirmAndSubmit;
  placeOrderRef.current = handlePlaceOrder; // kirishdan keyin eng so'nggi (yangi holatli) versiya chaqiriladi

  function confirmAndSubmit(opts) {
    if (submitLock.current) return;
    // «Qayerga yetkazamiz?» da mijoz uzoq saqlangan manzilni o'zi tasdiqlaganmi (onClick hodisasi emas, obyekt keladi)
    const farConfirmed = opts?.farConfirmed === true;

    /*
     * YAKUNIY HIMOYA: placeOrder aynan shu yerdan chaqiriladi.
     * handlePlaceOrder'dagi tekshiruvdan keyin auth/obuna qadamlari
     * (guest manzillari serverga sinxronlanishi mumkin) manzilni
     * o'zgartirib yuborgan bo'lishi mumkin — shuning uchun yuborishdan
     * oldin yana bir bor. Qulf (submitLock) hali O'RNATILMAGAN.
     */
    if (!isPickup && (!selectedAddress || !hasValidCoords(selectedAddress))) {
      setCheckout(null);
      if (!selectedAddress) setShowAddressSheet(true);
      else promptAddressPoint();
      return;
    }
    /*
     * Manzil almashtirilgan bo'lsa narx SHU manzil uchun hisoblanmaguncha
     * (yoki manzil radiusdan tashqarida bo'lsa) YUBORMAYMIZ. Tugma bu
     * holatda o'chiq turadi; bu — poyga holatiga qarshi oxirgi qulf.
     * submitLock O'RNATILMAGAN — mijoz kutib, qayta bosa oladi.
     */
    if (!isPickup && addressBlock) return;

    /*
     * OXIRGI HIMOYA: yuborish oldidan provayder yana bir bor
     * tekshiriladi. Yuqoridagi useEffect odatda buni allaqachon
     * hal qilgan bo'ladi, lekin poyga holati bo'lishi mumkin —
     * mijoz ro'yxat yuklanib bo'lgunicha tugmani bosib ulgursa.
     * Bu tekshiruvsiz serverga ulanmagan shlyuz nomi ketib,
     * mijoz "... hali ulanmagan" xatosini olardi.
     */
    if (noPayment) { setCheckout(null); alert(noPaymentText); return; }
    if (paymentMethod !== 'cash' && !cardAllowed) { setPaymentMethod('cash'); return; }
    if (paymentMethod === 'cash' && !cashAllowed && providers.length) { setPaymentMethod(providers[0].name); return; }
    if (paymentMethod !== 'cash' && !providers.some((p) => p.name === paymentMethod)) {
      if (providers.length) {
        setPaymentMethod(providers[0].name);
        return; // keyingi bosishda to'g'ri provayder bilan ketadi
      }
      setPaymentMethod('cash');
      alert(t('cardPaymentUnavailable'));
      return;
    }

    // Naqd o'chirilgan mijoz — sababini ko'rsatamiz (server baribir rad etardi)
    if (paymentMethod === 'cash' && cashBlock) {
      setCheckout(null);
      setCashLockedOpen(true);
      return;
    }

    submitLock.current = true;

    /*
     * Buyurtma mijoz TANLAGAN tizim bilan yaratiladi: server Payme havolasini faqat 'payme' buyurtmaga beradi.
     * Paynet server ro'yxatida alohida usul emas — u 'click' buyurtmasida to'lanadi.
     */
    const provider = paymentMethod === 'cash' ? null : (opts?.provider || paymentMethod);
    const orderMethod = !provider ? 'cash' : provider === 'payme' ? 'payme' : 'click';

    /*
     * MODAL ENDI DARHOL YOPILMAYDI.
     *
     * ILGARI: setCheckout(null) birinchi qator edi. Modal
     * ko'zdan yo'qolardi, uning `submitting` holati esa hech
     * qachon ko'rinmasdi. Mijoz uchun manzara shunday edi:
     * "Ha, yuborish" bosdim -> oyna yopildi -> bir necha soniya
     * HECH NARSA -> keyin birdan Click sahifasi. "Bosildimi
     * yoki yo'qmi?" degan shubha aynan shundan edi.
     *
     * ENDI: modal ochiq qoladi, tugma "Yuborilmoqda..." ga
     * o'tadi va bloklanadi. Mijoz jarayonni ko'rib turadi.
     * Modal faqat natija ma'lum bo'lgandan keyin yopiladi.
     */
    setPaying(true);
    setLastPaymentMethod(paymentMethod);
    const addrFields = isPickup ? { label: '', note: '' } : orderAddressFields(selectedAddress, { onceTitle: t('onceChip') });
    const addrLabel = addrFields.label;
    // Karta: aniq tizim (Click/Paynet) keyin to'lov oynasida tanlanadi — yorliq umumiy.
    // To'lov o'tgach server paymentMethod'ga haqiqiy tizim nomini yozadi.
    const paymentLabel = paymentMethod === 'cash' ? t('cash') : t('byCard');
    // Backendga yuboradi (async). Xato bo'lsa ham local rejim ishlaydi.
    placeOrder(groups, total, addrLabel, paymentLabel, orderMethod, user.phone, bonusApplied, {
      ...(reward.promo?.code ? { promoCode: reward.promo.code } : {}),
      fulfillment,
      timingMode,
      // Mijoz ko'rgan yetkazish narxi (server /maps/delivery-quote): orada o'zgarsa buyurtma 409 bilan to'xtaydi va savat yangilanadi
      ...(!isPickup ? { expectedFees: Object.fromEntries(groups.map((g) => [String(g.restaurant?._id || g.restaurant?.id || ''), quotes[g.restaurant.id]?.deliveryAvailable ? Number(quotes[g.restaurant.id].deliveryPrice) : NaN]).filter(([, v]) => Number.isFinite(v))) } : {}),
      // Restoranlarga ixtiyoriy izoh (bo'sh bo'lsa umuman yuborilmaydi)
      notes: notesForGroups(notes, groups),
      scheduledFor: timingMode === 'scheduled' ? (scheduledFor || timeSlots[0]?.value) : undefined,
      // Yetkazish nuqtasi — kuryer xaritada ko'radi
      ...(!isPickup && selectedAddress?.lat && selectedAddress?.lng
        ? {
            addressLat: Number(selectedAddress.lat),
            addressLng: Number(selectedAddress.lng),
          }
        : {}),
      // Podez, qavat, xonadon
      ...(!isPickup && selectedAddress
        ? {
            addressNote: addrFields.note,
          }
        : {}),
      /*
       * Qurilma qayerda ekani (YANGI GPS nuqta ≤ 15 daqiqa) — server yetkazish manzili bilan masofani hisoblab buyurtmaga yozadi,
       * restoran "mijoz manzildan 8 km uzoqda" belgisini ko'radi. Bir martalik manzilni mijoz o'zi tanlagan — bu ham tasdiq.
       */
      ...(!isPickup ? buildDeviceFields({ fix: useDeviceLocation.getState().fix, confirmedFar: farConfirmed || Boolean(oneTimeAddress) }) : {}),
    })
      .then(async (created) => {
        /*
         * Order so'rovi MUVAFFAQIYATLI yuborildi (cash yoki karta,
         * ikkalasi ham shu blok ichida) — checkout "niyati" endi
         * bajarildi, pendingIntent kerak emas. Xato holatida
         * ATAYLAB tozalanmaydi (pastga qarang, 17-band: pendingIntent
         * order yaratish uchun avtoritet emas, TTL o'zi tozalaydi).
         */
        clearPendingIntent();
        // Mijoz to'lov usulini almashtirsa: eski buyurtma(lar) id'si va tozalanadigan tanlovlar kerak bo'ladi
        lastCheckoutRef.current = {
          ids: (created?.subOrders || []).map((o) => o.backendId).filter(Boolean),
          reward,
          oneTime: oneTimeAddress,
        };
        // Promokod/bonus shu buyurtmaga yozildi — keyingi urinishda qayta yuborilmasin
        setReward({ promo: null, bonus: 0 });
        // Bir martalik manzil faqat shu buyurtma uchun edi: keyingi buyurtmada avtomatik tanlanmasin (xato bo'lsa — qoladi, qayta urinish mumkin)
        clearOneTime();

        // NAQD — buyurtma darhol restoranga boradi
        if (paymentMethod === 'cash') {
          useCart.getState().clear();
          clearCheckoutKey(); // to'lov yakunlandi — keyingi savat yangi key oladi
          resetNotes(); // izoh qoralamalari ham tozalanadi
          setPaying(false);
          setCheckout(null);
          submitLock.current = false;
          // Buyurtma restoranga yuborildi — "Buyurtma #G…" kuzatuv sahifasi avtomatik ochiladi
          goTrack(created?.orderId, 'sent');
          return;
        }

        /*
         * KARTA — buyurtma "to'lov kutilmoqda" holatida
         * yaratildi, restoranga hali KO'RINMAYDI.
         *
         * ═══ SAVAT ENDI DARHOL TOZALANMAYDI ═══
         *
         * ILGARI: Click havolasi olinishi bilanoq savat
         * tozalanardi va mijoz "Buyurtmalar" sahifasiga
         * yo'naltirilardi — pul hali yechilmagan bo'lsa ham!
         * Mijoz Click'dan to'lamasdan orqaga qaytsa: savati
         * yo'q, buyurtma "qabul qilindi" bo'lib ko'rinardi
         * (store/orders.js dagi eski xato bilan birga), holbuki
         * na pul yechilgan, na buyurtma restoranga chiqqan edi.
         *
         * ENDI: savat SAQLANADI. orderId localStorage'ga
         * yoziladi (lib/pendingPayment.js). Mijoz Click'dan
         * qaytganda, CartPage qayta ochilganda serverdan
         * HAQIQIY holat so'raladi (pastdagi useEffect) — faqat
         * isPaid:true bo'lsagina savat tozalanadi va buyurtma
         * faol qilinadi.
         */
        const orderId = created?.orderId;

        if (!orderId) {
          // Buyurtma ID kelmadi — to'lovni boshlab bo'lmaydi.
          // Savat saqlanadi, mijoz qayta urinishi mumkin.
          setPaying(false);
          setCheckout(null);
          submitLock.current = false;
          alert(t('orderCreatedPaymentFailed'));
          return;
        }

        try {
          savePendingPayment(orderId, provider);

          /*
           * Tartib MUHIM: avval havola ochiladi, keyin holat
           * tozalanadi. Aks holda tugma bir lahzaga oddiy
           * holatiga qaytib, "hech narsa bo'lmadi" taassuroti
           * berardi.
           */
          // Yagona to'lov oynasi: tizim (Click/Paynet) shu yerda tanlanadi, havolalar oynada oldindan olinadi
          setPayOrder({ orderId, amount: total });
          setPaying(false);
          // Oyna yopilmaydi: o'sha oynada havola olinadi va ochiladi
          submitLock.current = false;

          /*
           * NAVIGATE QILINMAYDI. Mijoz CartPage'da qoladi —
           * Telegram `openLink` WebApp'ni yopmaydi, orqa fonda
           * ochiq turadi. Click'dan "orqaga" qaytganda mijoz
           * xuddi shu sahifani, xuddi shu savatni ko'radi.
           * Sahifa pastdagi useEffect orqali to'lov holatini
           * o'zi kuzatib boshlaydi (pollingCheck).
           */
        } catch (e) {
          // To'lov havolasi olinmadi — savat SAQLANADI.
          // Buyurtma 'awaiting_payment' holatida qoladi va
          // restoranga ko'rinmaydi. Mijoz qayta urinishi mumkin.
          setPaying(false);
          setCheckout(null);
          submitLock.current = false;
          alert(
            (e.message && e.message !== 'STALE_CART_ID' ? e.message : t('paymentConnectionFailed'))
            + '\n\n' + t('cartSavedRetryOrCash'),
          );
        }
      })
      .catch((e) => {
        // Buyurtma YARATILMADI — savat saqlanadi, mijoz
        // taomlarini yo'qotmaydi va qayta urinishi mumkin.
        setPaying(false);
        setCheckout(null);
        submitLock.current = false;
        // Admin naqdni hozirgina o'chirgan (ilova eski ma'lumotda edi) — qulflaymiz va sababini ko'rsatamiz
        if (e?.code === 'CUSTOMER_CASH_DISABLED') {
          updateUser({ cashDisabled: { active: true, reason: e.data?.reason || '', at: e.data?.at || null } });
          if (providers.length) setPaymentMethod(providers[0].name);
          setCashLockedOpen(true);
          return;
        }
        // Admin to'lov usulini hozirgina o'zgartirgan: restoran sharti qayta yuklanadi, mijoz ochiq usulni tanlaydi
        if (e?.code === 'CARD_DISABLED' || e?.code === 'CASH_DISABLED') {
          setRestReload((n) => n + 1);
          alert(e.message + '\n\n' + t('cartSavedRetry'));
          return;
        }
        // Yetkazish narxi ko'rganidan keyin o'zgargan (kuryer smenasi / restoran narxi): savat jonli yangilanadi, mijoz qayta tasdiqlaydi
        if (e?.code === 'DELIVERY_FEE_CHANGED') {
          refreshDeliveryNow();
          alert(t('deliveryFeeChanged'));
          return;
        }
        if (e?.code === 'USER_BLOCKED') return; // butun ekranli "bloklangan" oynasi ochiladi
        // Promokod/bonus endi yaroqsiz (masalan boshqa mijoz ulgurib ishlatdi): olib tashlaymiz, mijoz qayta yuboradi
        if (isRewardError(e)) {
          setReward((r) => ({ promo: String(e.code).startsWith('PROMO') ? null : r.promo, bonus: e.code === 'BONUS_INSUFFICIENT' ? 0 : r.bonus }));
          alert(promoErrorText(t, e) + '\n\n' + t('cartSavedRetry'));
          return;
        }
        // Bir nechta restoran + karta hozircha yoqilmagan: savat saqlanadi, mijoz naqd tanlashi yoki alohida buyurtma berishi mumkin
        if (e?.code === 'MULTI_CARD_UNAVAILABLE' || e?.code === 'MULTI_CARD_PROVIDER_UNSUPPORTED') {
          alert(t('multiCardUnavailable') + '\n\n' + t('cartSavedRetry'));
          return;
        }
        // Savat o'zgargan, lekin eski key qolgan: yangi key bilan qayta urinish mumkin
        if (e?.code === 'CHECKOUT_KEY_REUSED') {
          clearCheckoutKey();
          alert(t('checkoutKeyReused'));
          return;
        }
        alert(
          (e?.message === 'STALE_CART_ID' ? t('staleCartError') : (e?.message || t('orderNotSent')))
          + '\n\n' + t('cartSavedRetry'),
        );
      });
  }

  function savePhone() {
    updateUser({ phone: phoneDraft });
    syncPhoneToServer(phoneDraft); // hisobga ham (bir marta; buyurtmani to'xtatmaydi)
    setShowPhoneEdit(false);
  }

  return (
    <div className="app-shell cart">
      {sentOverlay}
      <header className="cart-header">
        {hasTelegramBack() ? <span className="cart-header__btn" style={{ visibility: 'hidden' }} aria-hidden="true" /> : (
          <button onClick={goBack} aria-label={t('back')} className="cart-header__btn">
            <Icon name="arrowLeft" size={21} color="var(--ink)" />
          </button>
        )} 

        {/* Sarlavha o'rniga foydali ma'lumot: vaqt va muassasa */}
        <div className="cart-header__center">
          {groups.length > 0 && (
            <div className="cart-header__sub">
              {etaText} · {groups.length === 1
                ? groups[0].restaurant.name
                : `${groups.length} ${t('establishmentsCount')}`}
            </div>
          )}
        </div>

        <button onClick={confirmClear} aria-label={t('clearCart')} className="cart-header__btn">
          <Icon name="trash" size={19} color="var(--muted)" />
        </button>
      </header>

      {/*
        Eski to'lanmagan buyurtma — mijoz Click'dan to'lamasdan
        qaytgan bo'lishi mumkin. Savat SAQLANGAN (endi darhol
        tozalanmaydi), lekin mijoz nima bo'lganini bilishi kerak:
        yo eski to'lovni davom ettiradi, yo undan voz kechib
        yangisini beradi.
      */}
      {pendingCheck?.unpaid && (
        <PendingPaymentNotice
          onRetry={retryPendingPayment}
          retrying={retrying}
          onDismiss={dismissPendingPayment}
        />
      )}

      {removedNote && (
        <div className="cart-removed">
          <Icon name="info" size={15} color="var(--info)" />
          <span>{removedNote}</span>
        </div>
      )}

      {groups.length > 1 && (
        <div className="cart-multi-hint">
          <Icon name="bag" size={18} color="var(--brand)" />
          <div>{groups.length} ta restoran · har biri alohida yetkaziladi.</div>
        </div>
      )}

      {groups.map((group) => (
        <div key={group.restaurant.id} className="cart-group">
          <div className="cart-group__head">
            <div className="cart-group__icon" style={{ background: group.restaurant.tint }}>
              <Icon name={group.restaurant.icon} size={13} color="var(--brand)" />
            </div>
            <div className="cart-group__name">{group.restaurant.name}</div>
            <div className="cart-group__time">
              <Icon name="clock" size={12} color="var(--muted)" /> {group.restaurant.deliveryMin}–{group.restaurant.deliveryMax} {t('min')}
            </div>
          </div>
          <div className="cart-items">
            {group.items.map((item) => (
              <div key={item.key} className="cart-item">
                <div className="cart-item__photo">
                  <DishPhoto dish={item.dish} height={56} radius={12} iconSize={26} />
                </div>
                <div className="cart-item__body">
                  <div className="cart-item__top">
                    <div className="cart-item__name">{item.dish.name}</div>
                    <button onClick={() => removeItem(item.key)} aria-label={t('close')}>
                      <Icon name="trash" size={16} color="var(--muted)" />
                    </button>
                  </div>
                  {item.selectedOptions.length > 0 && (
                    <div className="cart-item__opts">{item.selectedOptions.map((o) => o.name).join(', ')}</div>
                  )}
                  <div className="cart-item__bottom">
                    <div className="cart-item__price">{formatSom(item.unitPrice * item.quantity)}</div>
                    <div className="qty-control">
                      <button onClick={() => decrement(item.key)} className="qty-btn qty-btn--minus" aria-label="−">
                        <Icon name="minus" size={14} color="var(--muted)" />
                      </button>
                      <span className="qty-value">{item.quantity}</span>
                      <button onClick={() => addItem(item.dish, 1, item.selectedOptions, item.note)} className="qty-btn qty-btn--plus" aria-label="+">
                        <Icon name="plus" size={14} color="var(--brand-text)" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <OrderNote
            value={notes[String(group.restaurant.id)] || ''}
            onChange={(v) => setNotes((prev) => ({ ...prev, [String(group.restaurant.id)]: limitTyping(v) }))}
            t={t}
            restaurantName={groups.length > 1 ? group.restaurant.name : ''}
            chips={[t('orderNoteChip1'), t('orderNoteChip2'), t('orderNoteChip3'), t('orderNoteChip4')]}
          />
        </div>
      ))}

      {/*
        ═══ BUYURTMA BO'LIMLARI — yangi dizayn (CheckoutParts.jsx / CheckoutSections.css) ═══
        Faqat KO'RINISH o'zgargan: holat, shartlar va bosish mantiqi avvalgidek.
      */}

      {/* Buyurtma turi — kuryer yoki o'zim olib ketaman */}
      <CoCard icon="bag" title={t('orderTypeTitle')}>
        <div className="co-grid2">
          <CoOption
            testId="co-fulfil-delivery"
            active={fulfillment === 'delivery'}
            disabled={!!deliveryOff}
            onClick={() => { if (deliveryOff) return; haptic(); setFulfillment('delivery'); }}
            media={<ScooterBadge />}
            title={t('deliveryTabTitle')}
            sub={deliveryOff
              ? t('notAvailable')
              : (pricing.deliveryFee === 0 ? t('free') : formatSom(pricing.deliveryFee))}
          />
          <CoOption
            testId="co-fulfil-pickup"
            active={fulfillment === 'pickup'}
            onClick={() => { haptic(); setFulfillment('pickup'); }}
            media={<Icon name="store" size={34} color="#5B6577" strokeWidth={1.7} />}
            title={t('pickupSelf')}
            sub={t('pickupSelfSub')}
          />
        </div>

        {/* Yetkazish mavjud emasligi haqida aniq ogohlantirish */}
        {deliveryOff && (
          <div className="cart-delivery-off">
            <Icon name="info" size={16} color="var(--appetite)" />
            <span>
              {deliveryOff.length === 1
                ? `${deliveryOff[0].name} ${t('restaurantNoDelivery')}`
                : t('someRestaurantsNoDelivery')}
              {' '}{t('canPickupInstead')}
            </span>
          </div>
        )}
      </CoCard>

      {/* Qachon — hozir yoki belgilangan vaqt */}
      <CoCard icon="clock" title={t('whenLabel')}>
        <div className="co-grid2 co-grid2--time">
          <button
            type="button"
            data-testid="co-time-asap"
            onClick={() => { haptic(); setTimingMode('asap'); }}
            className={`co-time ${timingMode === 'asap' ? 'is-active' : ''}`}
          >
            <Icon name={isPickup ? 'clock' : 'scooter'} size={26} color="currentColor" strokeWidth={1.9} />
            <span className="co-time__text">
              <b>{isPickup ? t('readyWhenDone') : t('asapLabel')}</b>
              <small>({isPickup
                ? t('approxOne').replace('{min}', prepMinutes)
                : t('approxRange').replace('{min}', etaLo).replace('{max}', etaHi)})</small>
            </span>
            {timingMode === 'asap' && <Icon name="circleCheck" size={20} color="#fff" />}
          </button>
          <button
            type="button"
            data-testid="co-time-scheduled"
            onClick={() => { haptic(); setTimingMode('scheduled'); }}
            className={`co-time ${timingMode === 'scheduled' ? 'is-active' : ''}`}
          >
            <Icon name="calendar" size={24} color="currentColor" strokeWidth={1.9} />
            <span className="co-time__text"><b>{t('scheduleLabel')}</b></span>
            {timingMode === 'scheduled'
              ? <Icon name="circleCheck" size={20} color="#fff" />
              : <Icon name="chevronRight" size={18} color="var(--muted)" />}
          </button>
        </div>

        {timingMode === 'asap' ? (
          <div className="co-hint">
            <Icon name="clock" size={26} color="var(--success)" strokeWidth={1.9} />
            <span className="co-hint__text">
              <span className="co-hint__title">
                {isPickup
                  ? t('readyAtApprox').replace('{time}', readyTimeLabel)
                  : t('deliveredAtApprox').replace('{time}', etaLabel)}
              </span>
              <span className="co-hint__sub">{t('hintMayChange')}</span>
            </span>
            <Icon name="chevronRight" size={18} color="var(--muted)" />
          </div>
        ) : (
          <div className="co-slots no-scrollbar">
            {timeSlots.map((slot) => (
              <button
                key={slot.value}
                type="button"
                onClick={() => { haptic(); setScheduledFor(slot.value); }}
                className={`co-slot ${scheduledFor === slot.value ? 'is-active' : ''}`}
              >
                {slot.label}
              </button>
            ))}
          </div>
        )}
      </CoCard>

      {/* Manzil — faqat yetkazishda */}
      {!isPickup && (
        <CoCard icon="pin" title={t('address')} warn={Boolean(selectedAddress) && needsPoint}>
          {selectedAddress ? (
            <>
              <div className="co-addr">
                <Icon name="pin" size={26} color="var(--brand)" />
                <div className="co-addr__body">
                  <div className="co-addr__title">{oneTimeAddress ? t('onceChip') : selectedAddress.title} · {selectedAddress.address}</div>
                  {needsPoint
                    ? <div className="co-addr__warn">{t('addressPointMissing')}</div>
                    : <div className="co-sub">{oneTimeAddress ? t('onceSub') : t('deliveryAddress')}</div>}
                </div>
                {oneTimeAddress ? (
                  /* Bir martalik: saqlangan manzilga qaytish (saqlangan manzil tahrirlash oynasi unga mos EMAS); saqlangani yo'q bo'lsa — tugma yo'q */
                  savedAddress && (
                    <button
                      type="button"
                      data-testid="co-addr-back-saved"
                      onClick={() => { haptic(); clearOneTime(); }}
                      className="co-pill"
                    >
                      <Icon name="pin" size={16} color="var(--ink)" />
                      {t('onceBackShort')}
                    </button>
                  )
                ) : (
                  /* Xarita: tanlangan manzilni xaritada ko'rish/nuqtasini to'g'rilash (mavjud AddressEditSheet) */
                  <button
                    type="button"
                    data-testid="co-addr-map"
                    onClick={() => { haptic(); setShowAddressEdit(true); }}
                    className="co-pill"
                  >
                    <Icon name="map" size={16} color="var(--ink)" />
                    {t('mapBtn')}
                  </button>
                )}
              </div>
              <button
                type="button"
                data-testid="co-addr-change"
                onClick={needsPoint ? openAddressFix : () => setShowAddressSheet(true)}
                className="co-rowbtn"
              >
                <Icon name="home" size={20} color="var(--ink)" />
                <span>{t('changeAddress')}</span>
                <Icon name="chevronRight" size={18} color="var(--muted)" />
              </button>
            </>
          ) : (
            <button
              type="button"
              data-testid="co-addr-change"
              onClick={() => setShowAddressSheet(true)}
              className="co-rowbtn co-rowbtn--required"
            >
              <Icon name="pin" size={20} color="var(--brand)" />
              <span>{t('address')}</span>
              <Icon name="chevronRight" size={18} color="var(--muted)" />
            </button>
          )}
        </CoCard>
      )}

      {/* Olib ketish manzili — restoran qayerdan olinadi */}
      {isPickup && groups.length > 0 && (
        <CoCard icon="pin" title={t('pickupAddressTitle')}>
          {groups.map((g) => (
            <div key={g.restaurant.id} className="co-pickup-row">
              <b>{g.restaurant.name}</b>
              {g.restaurant.address && <span> — {g.restaurant.address}</span>}
            </div>
          ))}
        </CoCard>
      )}

      {/* Bog'lanish — telefon */}
      <CoCard icon="phone" title={t('contactTitle')}>
        <button
          type="button"
          data-testid="co-phone"
          onClick={() => { setPhoneDraft(user.phone || ''); setShowPhoneEdit(true); }}
          className={`co-phone ${user.phone ? '' : 'is-required'}`}
        >
          <span className="co-phone__icon">
            <Icon name="phone" size={22} color={user.phone ? 'var(--success)' : 'var(--brand)'} />
          </span>
          <span className="co-phone__body">
            <div className="co-phone__num">{user.phone || '+998 __ ___ __ __'}</div>
            <div className="co-sub">{t('phoneRowLabel')}</div>
          </span>
          <span className="co-pill">
            <Icon name="edit" size={15} color="var(--ink)" />
            {t('changeBtn')}
          </span>
        </button>
      </CoCard>

      {cashLockedOpen && (
        <CashLockedSheet
          info={cashBlock}
          cardAvailable={providers.length > 0}
          onClose={() => setCashLockedOpen(false)}
          onPickCard={() => { if (providers.length) setPaymentMethod(providers[0].name); setCashLockedOpen(false); setCheckout('pay'); }}
        />
      )}

      {/* Qo'shimcha tavsiya — "Hech narsani unutmadingizmi?" */}
      <CartUpsell groups={groups} />

      {/* Promokod va bonus balansi — admin yoqqan bo'lsagina ko'rinadi */}
      <CheckoutRewards foodTotal={rewardFood} value={reward} onChange={setReward} ensureAuth={() => ensureAuth()} />

      {/* LokmaGo sovg'a-bonusi: olingan sovg'a yoki "yana X so'm" */}
      <GiftBonusBanner perRestaurant={pricing.perRestaurant} quote={giftQuote} />

      {/* Hisob */}
      <div className="cart-summary cs2">
        <div className="cs2__head">
          <span className="cs2__head-ic" aria-hidden="true"><DocIcon /></span>
          <span className="cs2__head-title">{t('accountLabel')}</span>
        </div>
        {groups.length === 1 && <ReceiptItems group={groups[0]} />}
        <Row label={t('productsLabel')} value={formatSom(pricing.subtotal)} />
        {giftItems.length > 0 && <GiftLines items={giftItems} />}
        {!isPickup && (
          <Row
            label={
              pricing.perRestaurant?.[0]?.quote?.distanceKm
                ? `${t('delivery')} · ${pricing.perRestaurant[0].quote.distanceKm} km`
                : t('delivery')
            }
            value={
              quoteLoading ? '...'
                : pricing.deliveryFee === 0 ? t('free')
                  : formatSom(pricing.deliveryFee)
            }
          />
        )}
        {pricing.serviceFee > 0 && (
          <Row label={t('serviceFee')} value={formatSom(pricing.serviceFee)} />
        )}
        {/* Olib ketish chegirmasi — mijoz nima uchun arzonlaganini
            ko'rishi kerak, aks holda summa tushunarsiz o'zgaradi */}
        {pricing.pickupDiscount > 0 && (
          <div className="cart-summary__row cart-summary__row--bonus">
            <span>{t('pickupDiscountLabel')}</span>
            <span>−{formatSom(pricing.pickupDiscount)}</span>
          </div>
        )}
        {promoApplied > 0 && (
          <div className="cart-summary__row cart-summary__row--bonus cart-summary__row--promo">
            <span>{t('promoDiscountLabel')}</span>
            <span>−{formatSom(promoApplied)}</span>
          </div>
        )}
        {bonusApplied > 0 && (
          <div className="cart-summary__row cart-summary__row--bonus">
            <span>{t('bonusDiscountLabel')}</span>
            <span>−{formatSom(bonusApplied)}</span>
          </div>
        )}
        {/* Bir nechta restoran: har biri alohida buyurtma va alohida yetkazish; to'lov esa BITTA */}
        {pricing.perRestaurant.length >= 2 && (
          <div className="cart-summary__split" data-testid="cart-split">
            <div className="cart-summary__split-title">{t('perRestaurantTitle')}</div>
            {pricing.perRestaurant.map((r) => {
              const rTotal = r.subtotal + (isPickup ? 0 : r.deliveryFee) + r.serviceFee - r.pickupDiscount;
              return (
                <div className="cart-summary__split-item" key={r.restaurant.id || r.restaurant._id}>
                  <div className="cart-summary__split-name">{r.restaurant.name}</div>
                  <ReceiptItems group={groups.find((g) => String(g.restaurant.id) === String(r.restaurant.id || r.restaurant._id))} hideName />
                  <Row label={t('productsLabel')} value={formatSom(r.subtotal)} />
                  {!isPickup && (
                    <Row label={t('delivery')} value={r.deliveryFee === 0 ? t('free') : formatSom(r.deliveryFee)} />
                  )}
                  <Row label={t('total')} value={formatSom(rTotal)} />
                </div>
              );
            })}
          </div>
        )}
        <div className="cart-summary__total">
          <span>{t('total')}</span>
          <span>{formatSom(total)}</span>
        </div>
        {pricing.perRestaurant.length >= 2 && paymentMethod !== 'cash' && (
          <div className="cart-summary__note">{t('groupPaymentNote')}</div>
        )}
      </div>

      <div style={{ flex: 1 }} />

      <div className="cart-footer">
        {/* Yetkazish: narx va vaqt — alohida axborot bloki (ikonkalar bilan) */}
        <div className="cs2-info">
          <div className="cs2-info__cell">
            <span className="cs2-info__ic" aria-hidden="true"><TruckIcon /></span>
            <span className="cs2-info__text">
              <span className="cs2-info__label">{isPickup ? t('delivery') : t('deliveryPriceLabel')}</span>
              <span className={`cs2-info__value${!isPickup && pricing.deliveryFee === 0 && !quoteLoading ? ' is-free' : ''}`}>
                {isPickup
                  ? t('youWillPickup')
                  : quoteLoading ? '...' : pricing.deliveryFee === 0 ? t('free') : formatSom(pricing.deliveryFee)}
              </span>
            </span>
          </div>
          <span className="cs2-info__sep" aria-hidden="true" />
          <div className="cs2-info__cell">
            <span className="cs2-info__ic" aria-hidden="true"><ClockIcon /></span>
            <span className="cs2-info__text">
              <span className="cs2-info__label">{t('deliveryTimeLabel')}</span>
              <span className="cs2-info__value">{etaText || '—'}</span>
            </span>
          </div>
        </div>

        {/* TAKSI jadvali yonib turgan restoranlar: buyurtma taksida yetkaziladi (server /maps/delivery-quote `viaTaxi`) */}
        {!isPickup && taxiRests.length > 0 && (
          <TaxiNotice
            variant="cart"
            text={taxiRests.length === pricing.perRestaurant.length
              ? t('taxiCartNote')
              : t('taxiCartNoteNamed', { names: taxiRests.map((g) => g.restaurant?.name).filter(Boolean).join(', ') })}
          />
        )}

        {/* Bepul yetkazishgacha qolgan summa */}
        {gapToFree > 0 && (
          <div className="cart-footer__gap">
            {t('gapToFreeText')} <b>{formatSom(gapToFree)}</b> {t('gapToFreeSuffix')}
          </div>
        )}

        {/* Yetkazish radiusidan tashqarida */}
        {pricing.outOfRange?.map((r) => (
          <div key={`range-${r.restaurant.id}`} className="cart-footer__warn cart-footer__warn--closed">
            <Icon name="info" size={14} color="var(--danger)" />
            <span>{r.quote.reason || `${r.restaurant.name} ${t('noDeliveryToAddress')}`}</span>
          </div>
        ))}

        {/* Yopiq restoranlar */}
        {pricing.closed.map((c) => {
          const r = c.restaurant;
          return (
            <div key={`closed-${r.id || r._id}`} className="cart-footer__warn cart-footer__warn--closed">
              <Icon name="clock" size={14} color="var(--danger)" />
              <span>
                <b>{r.name}</b> {isOffToday(r) ? t('closedToday').toLowerCase() : t('restaurantClosedNow')}
                {r.openTime && ` · ${t('workingHoursRange')} ${r.openTime}–${r.closeTime}`}
                {workDaysLabel(r) && ` · ${workDaysLabel(r)}`}
              </span>
            </div>
          );
        })}

        {/* Yaqin manzil minimalkasi qo'llandi (odatiy minimalkadan past) */}
        {pricing.perRestaurant.filter((r) => r.nearMin && r.minCheck.ok).map((r) => (
          <div key={`near-${r.restaurant.id || r.restaurant._id}`} className="cart-footer__warn cart-footer__warn--near">
            <Icon name="pin" size={14} color="#16a34a" />
            <span>
              <b>{r.restaurant.name}</b>:{' '}
              {t('nearMinApplied')
                .replace('{km}', Number(r.nearMin.radiusKm).toLocaleString('ru-RU'))
                .replace('{sum}', formatSom(r.nearMin.minOrderAmount))}
            </span>
          </div>
        ))}

        {/* Minimal summaga yetmagan restoranlar */}
        {pricing.blocked.map((b) => (
          <div key={b.restaurant.id || b.restaurant._id} className="cart-footer__warn">
            <Icon name="info" size={14} color="var(--info)" />
            <span>
              <b>{b.restaurant.name}</b>: {t('addMoreProductsPrefix')}{' '}
              <b>{formatSom(b.minCheck.missing)}</b>{t('addMoreProductsSuffix')}
            </span>
          </div>
        ))}

        {/*
          To'lov tugmasi (soni + summa). Eski to'lanmagan
          buyurtma bo'lsa O'CHIRILADI — mijoz avval yuqoridagi
          eslatmadan uni hal qilishi kerak (davom ettirish yoki
          bekor qilish). Aks holda ikkita parallel buyurtma
          paydo bo'lishi mumkin edi.
        */}
        <button
          onClick={handlePlaceOrder}
          className={`cart-paybtn${paying ? ' is-loading' : ''}`}
          disabled={paying || !pricing.canOrder || pendingCheck?.unpaid}
        >
          <span className="cart-paybtn__count">{itemCount}</span>
          <span className="cart-paybtn__label">{paying ? t('loading') : t('payTotal')}</span>
          <span className="cart-paybtn__sum">{formatSom(total)}</span>
          <span className="cart-paybtn__go" aria-hidden="true"><ArrowRightIcon /></span>
        </button>
      </div>

      {showAddressSheet && (
        <AddressSheet
          addresses={user.addresses}
          selectedId={oneTimeAddress ? null : selectedAddress?.id}
          onSelect={(id) => { clearOneTime(); setDefaultAddress(id); setShowAddressSheet(false); }}
          onAdd={() => { setShowAddressSheet(false); setShowAddressFlow(true); }}
          onCurrent={() => { setShowAddressSheet(false); setShowOnceSheet(true); }}
          onClose={() => setShowAddressSheet(false)}
        />
      )}

      {/* Yangi manzil qo'shish oqimi (joylashuv → qidiruv → tafsilotlar) */}
      {showAddressFlow && (
        <AddressFlow
          onSave={(addr) => { clearOneTime(); addAddress(addr); }}
          onClose={() => setShowAddressFlow(false)}
        />
      )}

      {/* Hozirgi joyimga yetkazish — mustaqil oyna (saqlangan manzili yo'q mijoz ham buyurtma bera oladi) */}
      {showOnceSheet && (
        <CurrentLocationSheet
          restaurants={mapRestaurants}
          initial={oneTimeAddress}
          onConfirm={(addr) => { setOneTime(addr); setShowOnceSheet(false); }}
          onClose={() => setShowOnceSheet(false)}
        />
      )}

      {/* Tanlangan manzilni tahrirlash (tasdiqlash qadamidan) */}
      {showAddressEdit && selectedAddress && !oneTimeAddress && (
        <AddressEditSheet
          address={selectedAddress}
          onSave={(patch) => updateAddress(selectedAddress.id, patch)}
          onClose={() => setShowAddressEdit(false)}
        />
      )}

      {showPhoneEdit && (
        <div onClick={() => setShowPhoneEdit(false)} className="sheet-overlay">
          <div onClick={(e) => e.stopPropagation()} className="sheet">
            <div className="sheet__title">{t('phoneLabel')}</div>
            <input
              value={phoneDraft}
              onChange={(e) => setPhoneDraft(e.target.value)}
              inputMode="tel"
              placeholder="+998 90 123 45 67"
              autoFocus
              className="input-lg"
            />
            <button onClick={savePhone} disabled={phoneDraft.trim().length < 9} className="btn-primary btn-block">
              {t('save')}
            </button>
            {/* Ixtiyoriy: raqamni Telegram orqali ulashish — yozish shart emas, raqam hisobga tasdiqlanadi */}
            {canRequestContact() && (
              <button
                type="button"
                className="btn-block"
                style={{ marginTop: 8, padding: '12px', borderRadius: 14, border: '1px solid var(--line)', fontWeight: 600, color: 'var(--ink)' }}
                onClick={async () => {
                  haptic();
                  const okVerified = await requestContactNow();
                  const fresh = useUser.getState().user.phone;
                  if (okVerified && fresh) { setPhoneDraft(fresh); setShowPhoneEdit(false); }
                }}
              >
                📱 {t('shareTelegramPhone')}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Manzilni tasdiqlash (faqat yetkazishda) */}
      {checkout === 'address' && !isPickup && (
        <OrderConfirmModal
          pricing={pricing}
          total={total}
          submitting={paying}
          onClose={() => setCheckout(null)}
          onConfirm={() => setCheckout('pay')}
          address={selectedAddress}
          addressBlock={addressBlock}
          onChooseAddress={() => setShowAddressSheet(true)}
          onEditAddress={() => setShowAddressEdit(true)}
          onUseOneTime={setOneTime}
          onClearOneTime={clearOneTime}
          hasSavedAddress={Boolean(savedAddress)}
          restaurants={mapRestaurants}
        />
      )}

      {/*
        Yagona to'lov oynasi: Naqd / Karta (Click · Payme · Paynet). Buyurtma yaratilguncha va yaratilgandan keyin
        BITTA komponent — tanlangan tizim yo'qolmaydi. Savat to'lov tasdiqlanmaguncha saqlanadi.
      */}
      {(checkout === 'pay' || payOrder) && (
        <PaymentPickerSheet
          orderId={payOrder?.orderId}
          amount={payOrder?.amount}
          orderMethod={payOrder?.method}
          available={providers.map((p) => p.name)}
          openUrl={openPaymentUrl}
          onChoose={(name) => payOrder && savePendingPayment(payOrder.orderId, name)}
          onClose={() => { if (submitLock.current || resubmit) return; setPayOrder(null); setCheckout(null); }}
          choose={checkout === 'pay' ? {
            method: paymentMethod === 'cash' ? 'cash' : 'card',
            onMethod: (m) => (m === 'cash' ? setPaymentMethod('cash') : pickCardProvider()),
            cashAllowed,
            cashLocked: Boolean(cashBlock),
            onCashLocked: () => { haptic(); setCheckout(null); setCashLockedOpen(true); },
            cardEnabled: onlineAvailable && cardAllowed,
            cardNote: noPayment ? noPaymentText
              : !cardAllowed ? t('cardOffRestaurant')
              : onlineAvailable ? ''
              : !CARD_PAYMENT_ENABLED ? t('cardTemporarilyOff')
                : providersFailed ? t('paymentConnectionFailed') : t('cardPaymentUnavailable'),
            total,
            groupCount: groups.length,
            submitting: paying,
            blocked: addressBlock?.kind || null,
            onSubmit: confirmAndSubmit,
            onSwitch: switchMethod,
            onBack: isPickup ? null : () => setCheckout('address'),
          } : null}
        />
      )}
      {AuthGate}
      {SubscriptionGate}
    </div>
  );
}

// "Hisob" ichidagi buyurtma tarkibi: nechta · nima · qancha (restoran kesimida)
function ReceiptItems({ group, hideName = false }) {
  if (!group) return null;
  return (
    <div className="cs2-items" data-testid="receipt-items">
      {!hideName && <div className="cs2-items__rest">{group.restaurant.name}</div>}
      {group.items.map((item) => (
        <div className="cs2-items__row" key={item.key}>
          <span className="cs2-items__qty">{item.quantity}×</span>
          <span className="cs2-items__name">
            {item.dish.name}
            {item.selectedOptions.length > 0 && <small>{item.selectedOptions.map((o) => o.name).join(', ')}</small>}
          </span>
          <span className="cs2-items__price">{formatSom(item.unitPrice * item.quantity)}</span>
        </div>
      ))}
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="cart-summary__row">
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}

// "Hech narsani unutmadingizmi?" — savatдаgi restoran menyusидан tavsiya.
// Savatда bo'lmagan taomlarни ko'rsatadi (upsell).
function CartUpsell({ groups }) {
  const t = useT();
  const addItem = useCart((s) => s.addItem);
  const items = useCart((s) => s.items);
  const firstRestaurantId = groups[0]?.restaurant?.id;
  const { data: dishes = [] } = useDishes(firstRestaurantId);

  if (!firstRestaurantId || dishes.length === 0) return null;

  // Savatда bor taomlar ID'lari
  const inCartIds = new Set(items.map((i) => i.dish.id || i.dish._id));
  // Savatда yo'q, mavjud taomlar (eng ko'pi 6 ta)
  const suggestions = dishes
    .filter((d) => !inCartIds.has(d.id || d._id) && d.isAvailable !== false)
    .slice(0, 6);

  if (suggestions.length === 0) return null;

  const meta = groups[0].restaurant;
  const add = (dish) => {
    haptic();
    // Restoran meta'sini biriktiramiz (savat to'g'ri ishlashi uchun)
    addItem({
      ...dish,
      restaurantId: firstRestaurantId,
      restaurantName: meta.name,
      restaurantTint: meta.tint,
      restaurantIcon: meta.icon,
      restaurantDeliveryMin: meta.deliveryMin,
      restaurantDeliveryMax: meta.deliveryMax,
      restaurantDeliveryFee: meta.deliveryFee,
    }, 1, []);
  };

  return (
    <div className="cart-upsell">
      <h2 className="cart-upsell__title">{t('unforgettableTitle')}</h2>
      <div className="cart-upsell__row no-scrollbar">
        {suggestions.map((d) => (
          <div key={d.id || d._id} className="upsell-card">
            <div className="upsell-card__photo">
              <DishPhoto dish={d} height={110} radius={14} iconSize={34} />
            </div>
            <div className="upsell-card__name">{d.name}</div>
            <div className="upsell-card__price">{formatSom(d.price)}</div>
            <button onClick={() => add(d)} className="upsell-card__add" aria-label={t('add')}>
              <Icon name="plus" size={18} color="var(--brand)" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * "To'lov hali yakunlanmagan" eslatmasi.
 *
 * Mijoz Click sahifasidan to'lamasdan qaytganda ko'rinadi.
 * Ikki chiqish yo'li: to'lovni DAVOM ETTIRISH (eski buyurtma
 * uchun yangi havola) yoki undan VOZ KECHISH (savat saqlanadi,
 * yangi buyurtma bera oladi — eski awaiting_payment yozuv
 * serverda zararsiz osilib qoladi).
 */
function PendingPaymentNotice({ onRetry, onDismiss, retrying }) {
  const t = useT();
  return (
    <div className="cart-pending">
      <Icon name="info" size={18} color="var(--brand)" />
      <div className="cart-pending__text">
        <b>{t('paymentNotCompleted')}</b>
        <span>{t('previousOrderUnpaid')}</span>
      </div>
      <div className="cart-pending__actions">
        <button onClick={onDismiss} className="cart-pending__btn cart-pending__btn--ghost">
          {t('cancel')}
        </button>
        <button
          onClick={onRetry}
          disabled={retrying}
          className={`cart-pending__btn cart-pending__btn--primary${retrying ? ' is-loading' : ''}`}
        >
          {retrying ? t('loading') : t('continueBtn')}
        </button>
      </div>
    </div>
  );
}
