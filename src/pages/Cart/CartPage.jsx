import { useBack } from '@/hooks/useBack';
import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '@/components/Icon';
import { DishPhoto } from '@/components/DishPhoto';
import { AddressSheet } from '@/components/AddressSheet';
import { OrderConfirmModal } from '@/components/OrderConfirmModal';
import { AddressEditSheet } from '@/components/AddressEditSheet';
import { CoCard, CoOption, ScooterBadge, CashArt, CardArt } from './CheckoutParts';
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
import { calcDeliveryFee, calcServiceFee, checkMinOrder, freeDeliveryGap, calcPickupDiscount } from '@/lib/pricing';
import { isOpenNow, isOffToday, workDaysLabel } from '@/lib/workHours';
import { useCartCleanup } from '@/hooks/useCartCleanup';
import { api, getAuthToken } from '@/api';
import { haptic, getTelegram } from '@/lib/telegram';
import { useDishes, useRestaurants } from '@/hooks/queries';
import { savePendingPayment, getPendingPayments, clearPendingPayment } from '@/lib/pendingPayment';
import { setPendingIntent, clearPendingIntent } from '@/lib/pendingIntent';
import { useRequireAuth } from '@/hooks/useRequireAuth';
import { useRequireSubscription } from '@/hooks/useRequireSubscription';
import { useModalBackClose } from '@/hooks/useModalBackClose';
import { hasValidCoords, deliveryAddressCheck } from '@/lib/addressCoords';
import { GiftBonusBanner, GiftLines, useGiftQuote } from '@/components/GiftBonus/GiftBonus';
import './Cart.css';
import { CARD_PAYMENT_ENABLED, filterCardProviders } from '@/config/features';


/*
 * Tŏlov provayderi -> kŏrsatiladigan nom.
 *
 * BITTA JOYDA: buyurtma tarixida ("Click orqali tŏlandi") va
 * savatdagi tanlaş tugmalarida BIR XIL nom ishlatiladi. Ilgari
 * ikkalasi alohida, mos kelmasligi mumkin bŏlgan luğat edi.
 * Paynet qŏşilganda faqat ŞU YERGA bitta qator qŏshiladi.
 */
const PROVIDER_LABEL = { payme: 'Payme', click: 'Click', paynet: 'Paynet' };

/*
 * Tŏlov sahifasini oçiş — ZAXIRA YŎL BILAN.
 *
 * MUAMMO (real qurilmada aniqlañan): "Ha, yuboriş" bosilganda
 * buyurtma YARATILARDI va tŏlov havolasi OLINARDI (server xatosi
 * yŏq — heç qanday ogohlantiriş çiqmasdi), lekin Click sahifasi
 * OCHILMASDI. Tugma şunçaki oddiy holatiga qaytardi.
 *
 * SABAB: tg.openLink() foydalanuvçi bosişidan KEYIN, `await`
 * tugagaç çaqiriladi — ya'ni brauzer nuqtai nazaridan bu endi
 * "foydalanuvçi harakati" (user gesture) doirasida emas. iOS
 * WKWebView bunday çaqiruvlarni jimgina bloklaydi: xato ham
 * bermaydi, hodisa ham yubormaydi.
 *
 * YEÇIM: openLink çaqiriladi, sŏng 1 soniya kutiladi. Agar
 * ilova hamon kŏrinib tursa (ya'ni heç qayerga ŏtilmagan),
 * ŏşa oynaniñ ŏzini tŏlov manziliga yŏnaltiramiz —
 * location.href user gesture talab qilmaydi, u har doim ishlaydi.
 *
 * Savat yŏqolmaydi: u localStorage'da saqlanadi va orderId
 * savePendingPayment() orqali yozib qŏyilgan, şuniñ uçun
 * Click'dan qaytgaç holat avtomatik tekshiriladi.
 */
/*
 * Tŏlov sahifasini ochish.
 *
 * ═══ BU FUNKSIYA FAQAT FOYDALANUVÇI BOSIŞI IÇIDA ÇAQIRILADI ═══
 *
 * Sabab: iOS WKWebView `openLink` kabi çaqiruvlarni faqat
 * foydalanuvçi harakati (tap) doirasida bajaradi. Ilgari u
 * `await api.getPaymentLink()` tugagaç çaqirilardi — bosiş
 * konteksti allaqaçon yopilgan bŏlardi va iOS çaqiruvni
 * JIMGINA bloklardi. Şuniñ uçun zaxira sifatida
 * `location.href` işlatilardi, u esa Mini App'niñ ŎZINI
 * Click sahifasiga almaştirib yuborardi:
 *   • orqaga qaytiş tugmasi yŏqolardi
 *   • Click sahifasi tŏliq ekraña çizilib, sarlavhasi
 *     Telegram tugmalari ostiga kirib ketardi
 *
 * ENDI: havola oldindan olinadi, mijozga tugma kŏrsatiladi va
 * u BOSGANDA şu funksiya ishlaydi. Çaqiruv haqiqiy bosiş
 * içida bŏlgani uçun `openLink` işonçli işlaydi —
 * Telegram Click'ni ŎZ içki brauzerida oçadi: tŏğri
 * joylaşuv, ŏz sarlavhasi va orqaga/yopish tugmasi bilan.
 */
function openPaymentUrl(url) {
  const tg = getTelegram();
  try {
    if (tg?.openLink) { tg.openLink(url); return; }
  } catch { /* pastdagi zaxira işlaydi */ }
  // Telegram taşqarisida (oddiy brauzer) — yañi oyna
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
  // Selectorlar alohida — useCart() tŏliq obyekt qaytaradi va
  // har store ŏzgarişida qayta render bŏladi.
  const items = useCart((s) => s.items);
  const addItem = useCart((s) => s.addItem);
  const decrement = useCart((s) => s.decrement);
  const removeItem = useCart((s) => s.removeItem);
  // Buyurtma tasdiqlaş modali — REACT HOOKLAR QOIDASI: bu yerda,
  // pastdagi "savat bŏş" erta return'idan OLDIN e'lon qilinişi
  // SHART. Avval pastda edi — buyurtma yuborilgaç savat
  // tozalanib (items.length===0 bŏlib) komponent erta return'ga
  // tuşardi, lekin bu hook oldiñi renderda çaqirilgan edi —
  // "Rendered fewer hooks than expected" xatosi şu tufayli
  // chiqardi. Endi barça shart-sharoitlarda bir xil sonda
  // hook chaqiriladi.
  const [showConfirm, setShowConfirm] = useState(false);
  const totalPrice = useCart((s) => s.totalPrice);
  const totalCount = useCart((s) => s.totalCount);
  const restaurantGroups = useCart((s) => s.restaurantGroups);
  const itemCount = totalCount();
  const user = useUser((s) => s.user);
  const updateUser = useUser((s) => s.updateUser);
  const addAddress = useUser((s) => s.addAddress);
  const setDefaultAddress = useUser((s) => s.setDefaultAddress);
  const updateAddress = useUser((s) => s.updateAddress);
  // Bir martalik "Hozirgi joyim" manzili: xotirada, FAQAT şu buyurtma uçun (lib/oneTimeAddress.js). Saqlañan manzillarga aralashmaydi.
  const oneTimeAddress = useOneTimeAddress((s) => s.address);
  const setOneTime = useOneTimeAddress((s) => s.set);
  const clearOneTime = useOneTimeAddress((s) => s.clear);
  const lastPaymentMethod = useUser((s) => s.lastPaymentMethod);
  const setLastPaymentMethod = useUser((s) => s.setLastPaymentMethod);
  const placeOrder = useOrders((s) => s.placeOrder);

  // Yetkaziş narxi — masofaga qarab serverda hisoblanadi
  const [quotes, setQuotes] = useState({});
  const [quoteLoading, setQuoteLoading] = useState(false);
  // Narx QAYSI manzil+savat uçun hisoblañani — manzil almaşganda eski narx
  // "yañi" deb kŏrsatilmasin (tasdiqlash qadami şuña qarab tugmani bloklaydi)
  const [quotesKey, setQuotesKey] = useState('');
  const [showAddressEdit, setShowAddressEdit] = useState(false);

  // Yopilgan restoran taomlari savatdan avtomatik çiqadi
  const [removedNote, setRemovedNote] = useState(null);

  useCartCleanup((name) => {
    setRemovedNote(`${name} yopilgani uçun taomlari savatdan olib taşlandi`);
    setTimeout(() => setRemovedNote(null), 6000);
  });

  // Manzil yoki savat ŏzgarganda yetkaziş narxi qayta sŏraladi.
  // Effekt selectedAddress e'lon qilingandan KEYIN turadi —
  // pastga qarang. (Boğliqlik massivi render paytida
  // hisoblanadi, şuniñ uçun tartib muhim.)

  // Sahifa oçilganda tepadan boshlanadi.
  // Aks holda oldiñi sahifadagi scroll holati saqlanib qoladi.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    // Içki scroll konteyner bŏlsa uni ham
    document.querySelector('.cart-scroll')?.scrollTo({ top: 0 });
  }, []);

  /*
   * ═══ KUTILAYOTGAN TŎLOVNI TEKŞIRIŞ ═══
   *
   * null        — kutilayotgan tŏlov yŏq, savat oddiy holatda
   * 'checkinğ  — serverdan javob kutilmoqda
   * { unpaid }  — tekşirildi, HALI TŎLANMAGAN (mijoz Click'dan
   *               tŏlamasdan qaytgan bŏlişi mumkin)
   *
   * Tekşiriş IKKI holatda işga tuşadi: sahifa oçilganda
   * (mount) VA mijoz Telegram WebApp'ga qaytganda
   * (visibilitychange/focus) — aynan Click'dan qaytgan payt shu.
   */
  const [pendingCheck, setPendingCheck] = useState(null);

  useEffect(() => {
    let cancelled = false;

    /*
     * BARÇA kutilayotgan tŏlovlar tekşiriladi, bittasi emas.
     *
     * Mijoz tŏlovni boşlab, tŏlamasdan qaytib, yana boşlaşi
     * mumkin — ŏşanda ikkita 'awaiting_payment' buyurtma bŏladi.
     * Ilgari faqat oxirgisi saqlanardi va birinçisi "kŏrinmas"
     * bŏlib qolardi: mijoz ŏşa eski havola orqali tŏlasa,
     * ilova buni sezmasdi va savat tozalanmasdi.
     *
     * Endi: agar ULARDAN BIRORTASI tŏlañan bŏlsa, savat
     * tozalanadi va kuzatuv sahifasiga ŏtiladi.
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
          // Heç biriga javob kelmadi — tarmoq muammosi.
          // Yozuvlar SAQLANADI, keyiñi tekşiruvda qayta urinamiz.
          setPendingCheck(null);
          return;
        }

        // Bekor bŏlganlarni rŏyxatdan çiqaramiz
        known
          .filter(({ order }) => order.status === 'cancelled')
          .forEach(({ pending }) => clearPendingPayment(pending.orderId));

        const paid = known.find(({ order }) =>
          order.isPaid || (order.status !== 'awaiting_payment' && order.status !== 'cancelled'));

        if (paid) {
          /*
           * PUL YEÇILDI — endi va FAQAT endi savat tozalanadi
           * va buyurtma faol qilinadi. loadActive() serverdan
           * HAQIQIY holatni oladi (Order.status), ya'ni
           * "Qabul qilindi" endi rost gap — restoran buyurtmani
           * çindan ham kŏrmoqda.
           *
           * Qolgan tŏlanmagan yozuvlar ham tozalanadi: savat
           * allaqaçon bŏşagani uçun ular endi ma'nosiz.
           */
          clearPendingPayment();
          useCart.getState().clear();
          await useOrders.getState().loadActive();
          if (!cancelled) {
            setPendingCheck(null);
            navigate('/order/track');
          }
          return;
        }

        // Hali heç biri tŏlanmagan — mijoz tŏlamagan yoki
        // Click sahifasini yopib yuborgan. Savat TEGILMAYDI.
        const waiting = known.find(({ order }) => order.status === 'awaiting_payment');
        setPendingCheck(waiting
          ? { unpaid: true, orderId: waiting.pending.orderId, provider: waiting.pending.provider }
          : null);
      } catch {
        // Kutilmagan xato — keyiñi tekşiruvda qayta urinamiz,
        // hozirça jim turamiz (savat baribir tegilmagan).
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

  /** Eski tŏlanmagan buyurtma uçun havolani qayta ochish. */
  const retryPendingPayment = async () => {
    if (!pendingCheck?.orderId || retrying) return;
    haptic();
    setRetrying(true);
    try {
      /*
       * Provayder AYNAN tŏlov boşlañandagisi bŏlişi shart.
       * Ilgari bu yerda lastPaymentMethod işlatilardi — mijoz
       * şu orada "Naqd" ga ŏtgan bŏlsa, server provider=cash
       * uçun 400 qaytarardi.
       */
      const provider = pendingCheck.provider || lastPaymentMethod;
      const { url } = await api.getPaymentLink(pendingCheck.orderId, provider);
      // Tŏğridan-tŏğri oçilmaydi — mijoz ŏzi bosadi
      setPayUrl(url);
    } catch (e) {
      alert(e.message || 'Tŏlov havolasini olib bŏlmadi');
    } finally {
      setRetrying(false);
    }
  };

  /*
   * Eski tŏlovdan voz keçiş — savat allaqaçon saqlañan,
   * mijoz darhol yañi buyurtma bera oladi. Serverdagi eski
   * 'awaiting_payment' yozuv şunçaki "osilib" qoladi — heç
   * qaçon heç kimga kŏrinmaydi va heç qanday pul harakati
   * bŏlmagani uçun zarari yŏq.
   */
  const dismissPendingPayment = () => {
    haptic();
    clearPendingPayment(pendingCheck?.orderId);
    setPendingCheck(null);
  };

  // Guruhlar memolanadi — restaurantGroups() har chaqirilganda
  // YAÑI massiv qaytaradi, memosiz pastdagi useMemŏlar
  // çeksiz qayta hisoblanardi.
  const groups = useMemo(() => restaurantGroups(), [items, restaurantGroups]);

  /*
   * Yetkaziş xizmati mavjudmi — serverdan JONLI tekshiriladi.
   *
   * Savatdagi `dish` obyektida bu ma'lumot bŏlmasligi mumkin
   * (eski localStorage yozuvi), şuniñ uçun restoranlar
   * rŏyxatidan olamiz. Savatdagi restoranlardan HEÇ BŎLMASA
   * BITTASIDA yetkaziş ŏçirilgan bŏlsa — butun buyurtmani
   * yetkazib bŏlmaydi (bitta kuryer hammasini olib keladi).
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
   * Tayyor tŏlov havolasi. Mavjud bŏlsa "Tŏlovga ŏtiş"
   * oynasi kŏrsatiladi — havola mijozniñ ŏz bosişi bilan
   * oçilişi uçun (izohga qarañ: openPaymentUrl).
   */
  const [payUrl, setPayUrl] = useState(null);

  // "Davom ettirish" bosilganda havola olinmoqda
  const [retrying, setRetrying] = useState(false);
  const [showAddressSheet, setShowAddressSheet] = useState(false);
  const [showAddressFlow, setShowAddressFlow] = useState(false);
  const [showOnceSheet, setShowOnceSheet] = useState(false);

  // Yetkaziş turi va vaqt
  const [fulfillment, setFulfillment] = useState('delivery'); // 'delivery' | 'pickup'
  const [timingMode, setTimingMode] = useState('asap');       // 'asap' | 'scheduled'
  const [scheduledFor, setScheduledFor] = useState(null);
  const isPickup = fulfillment === 'pickup';

  /*
   * Yetkaziş ŏçirilgan bŏlsa — avtomatik "Ŏzim olib
   * ketaman"ga ŏtkazamiz. Foydalanuvçi tanlab qŏygan bŏlsa
   * ham: aks holda tugma bosib bŏlmaydigan holatda qolib,
   * "nega buyurtma bermayapti" degan çalkaşlik bŏlardi.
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
   * ═══ TŎLOV PROVAYDERLARI — DINAMIK RŎYXAT ═══
   *
   * ILGARI: faqat {payme, click} — ikkita nom KODGA QATTIQ
   * YOZILGAN edi. Paynet qŏşilganda bu yerni ham, pastdagi
   * tanlaş tugmalarini ham qŏlda ŏzgartiriş kerak bŏlardi.
   *
   * ENDI: server /payments/status.available orqali QANDAY
   * provayder ulañan bŏlsa, ŏşani qaytaradi — registry
   * pattern (server: services/providers/index.js). Yañi
   * şlyuz (Paynet, keyinroq boşqasi) qŏşilsa, u FAQAT
   * serverda konfiguratsiya qilinişi bilan mijozga avtomatik
   * çiqadi — bu faylni ŏzgartiriş şart emas.
   */
  const [providers, setProviders] = useState([]);
  const [providersLoaded, setProvidersLoaded] = useState(false);
  const onlineAvailable = providers.length > 0;

  // Karta tanlañanda: birinçi mavjud provayder tanlanadi.
  // Faqat BITTA provayder bŏlsa mijoz ortiqça tanlov
  // kŏrmaydi — tŏğridan-tŏğri ŏşaña ŏtadi.
  const pickCardProvider = () => {
    if (!CARD_PAYMENT_ENABLED) return;   // vaqtinça ŏçirilgan (config/features.js)
    haptic();
    if (providers.length > 0) setPaymentMethod(providers[0].name);
  };

  /*
   * ═══ NAQD QABUL QILINADIMI ═══
   *
   * Restoran naqdni ŏçirgan bŏlsa, mijoz faqat karta orqali
   * tŏlay oladi. Savatda bir neça restoran bŏlsa — ulardan
   * BITTASI ham naqdni ŏçirgan bŏlsa, naqd kŏrsatilmaydi
   * (aks holda buyurtmaniñ bir qismi serverda rad etilardi).
   */
  /*
   * XATO TUZATILDI: qiymat savatdagi NUSXADAN ŏqilardi. Savatga
   * taom restoran sozlamasi ŏzgarişidan OLDIN soliñan bŏlsa,
   * nusxada eski qiymat turardi (yoki maydon umuman yŏq edi) —
   * natijada admin naqdni ŏçirgan bŏlsa ham mijozda "Naqd"
   * tugmasi aktiv qolaverardi.
   *
   * Endi avval JONLI ma'lumot (`freshRest` — serverdan olinadi),
   * u hali kelmagan bŏlsa nusxa ishlatiladi.
   */
  const [freshRest, setFreshRest] = useState({});

  const cashAllowed = groups.every((g) => {
    const live = freshRest[g.restaurant.id];
    const value = live?.cashEnabled ?? g.restaurant?.cashEnabled;
    return value !== false;
  });

  /*
   * Admin naqd tŏlovni ŏçirgan mijoz (buyurtmadan voz keçgan): "Naqd" qulflañan,
   * karta oldindan tanlanadi, "Naqd" bosilsa sababi kŏrsatiladi. Server ham tekshiradi.
   */
  const cashBlock = user?.cashDisabled?.active ? user.cashDisabled : null;
  const [cashLockedOpen, setCashLockedOpen] = useState(false);
  useEffect(() => {
    if (cashBlock && paymentMethod === 'cash' && providers.length) setPaymentMethod(providers[0].name);
  }, [cashBlock, paymentMethod, providers]);

  // Naqdmi yoki karta orqalimi
  const isCard = providers.some((p) => p.name === paymentMethod);

  /*
   * ═══ TANLAÑAN PROVAYDERNI HAQIQAT BILAN SOLIŞTIRIŞ ═══
   *
   * MUAMMO (real qurilmada kuzatilgan): mijoz "Karta orqali"
   * tanlagan bŏlsa ham serverdan "payme hali ulanmagan" xatosi
   * kelardi, garçi Click ulañan bŏlsa ham.
   *
   * SABAB: paymentMethod boşlanğiç qiymati saqlañan
   * lastPaymentMethod dan olinadi (store'dagi eski standart —
   * 'payme'). U MAVJUD provayderlar bilan heç qaçon
   * solishtirilmasdi. Natijada:
   *   • /payments/status faqat Click qaytaradi
   *   • paymentMethod esa 'payme' bŏlib qolaveradi
   *   • mijoz "Karta orqali" bosganda providers hali yuklanmagan
   *     bŏlsa, pickCardProvider heç narsa ŏzgartirmaydi
   *   • buyurtma 'payme' bilan yuboriladi -> 503
   *
   * YEÇIM: provayderlar rŏyxati kelişi bilan tanlovni
   * tekshiramiz. Saqlañan provayder endi mavjud bŏlmasa —
   * birinçi işlaydiganiga ŏtkazamiz, umuman bŏlmasa naqdga.
   * Şu bilan eski saqlañan qiymat heç qaçon serverga
   * yetib bormaydi.
   */
  useEffect(() => {
    if (!providers.length) return;
    if (paymentMethod === 'cash') return;
    if (providers.some((p) => p.name === paymentMethod)) return;
    setPaymentMethod(providers[0].name);
  }, [providers, paymentMethod]);

  /*
   * Provayderlar yuklandi, lekin BIRORTASI ham ulanmagan —
   * karta tanlab qŏyilgan bŏlsa naqdga qaytaramiz. Aks holda
   * mijoz ŏçirilgan tugma bilan qamalib qolardi.
   */
  useEffect(() => {
    /*
     * Restoran naqdni ŏçirgan va mijoz naqdda turgan bŏlsa —
     * kartaga ŏtkazamiz (savat oldin oçilgan bŏlişi mumkin).
     */
    if (!cashAllowed && paymentMethod === 'cash' && providers.length) {
      setPaymentMethod(providers[0].name);
      return;
    }

    if (providersLoaded && !providers.length && paymentMethod !== 'cash') {
      setPaymentMethod('cash');
    }
  }, [providersLoaded, providers.length, paymentMethod]);

  /*
   * ILGARI xato jimgina yutilardi (.catch(() => {})). Natijada
   * sŏrov yiqilsa `providers` bŏş qolib, "Karta orqali"
   * tugmasi UMUMAN KŎRINMASDI — mijoz karta bilan tŏlay
   * olmasdi va sababini ham bilmasdi.
   *
   * Endi bir marta qayta urinamiz (tarmoq uzilişi kŏpinça
   * bir martalik), keyin ham bŏlmasa holatni belgilab qŏyamiz —
   * mijozga "tŏlov tizimiga ulanib bŏlmadi" deb kŏrsatiladi.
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
   * ═══ SAQLAÑAN KARTALAR OLIB TAŞLANDI ═══
   *
   * Ilgari şu yerda "saqlañan karta"larni yuklab, tŏlov
   * oldidan mijozga tanlatib qŏyardi. Tekşirib çiqilganda:
   * tanlañan kartaniñ HAQIQIY tŏlovga HEÇ QANDAY ta'siri
   * yŏq edi — Click/Paynet baribir ŏz sahifasiga
   * yŏnaltiradi va mijoz kartani ŎŞA yerda (qayta) tanlaydi.
   *
   * Backend tomonda haqiqiy Click karta-token API'si
   * (services/clickCardToken.js — SMS orqali boğlaş, hatto
   * tŏlaş funksiyasi ham) bor, lekin mijoz uni HEÇ QAÇON
   * çaqirmagan — ya'ni "tanlañan karta" faqat kŏrinişda
   * turardi, funksiyasi yŏq edi. Bu çalğituvçi bŏlgani
   * uçun olib taşlandi (backend API tegilmadi — kelajakda
   * tŏğri ulaş mumkin).
   */
  const [bonusBalance, setBonusBalance] = useState(0);
  const [useBonus, setUseBonus] = useState(false);

  // Referal bonus balansini olamiz
  useEffect(() => {
    api.getReferralInfo().then((r) => setBonusBalance(r.bonusBalance || 0)).catch(() => {});
  }, []);

  /*
   * ═══ RESTORAN ŞARTLARINI YAÑILAB OLAMIZ ═══
   *
   * MUAMMO: savat restoran ma'lumotini taom qŏşilgan
   * paytdagi NUSXADAN oladi (cart store'dagi meta) va uni
   * heç qaçon yangilamaydi. Bundan ikki xil xato çiqadi:
   *
   *   1) Savatda eski taom yotgan bŏlsa va ŏşandan beri
   *      yañi maydon qŏşilgan bŏlsa (masalan olib ketiş
   *      çegirmasi) — u nusxada YŎQ va hisobga kirmaydi.
   *      Mijoz uçun bu "çegirma işlamayapti" bŏlib kŏrinadi.
   *
   *   2) Restoran şartni ŏzgartirsa (chegirma, yetkaziş
   *      haqi, minimal summa) savatdagi eski qiymat qoladi va
   *      mijoz kŏrgan summa server hisoblaganidan farq qiladi.
   *
   * Server baribir hammasini QAYTA hisoblaydi va u haqiqat
   * manbai. Şuniñ uçun mijozga ham aynan ŏşa şartlarni
   * kŏrsatişimiz kerak.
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
    // Restoranlar tŏplami ŏzgargandagina qayta sŏraymiz —
    // taom sonini ŏzgartiriş sŏrov yubormasin
  }, [groups.map((g) => g.restaurant.id).sort().join(',')]);

  /*
   * Manzil tasdiqlaş xaritasi uçun restoranlarniñ HAQIQIY koordinatalari (serverdan: freshRest, zaxira —
   * restoranlar rŏyxati). Koordinatasi yŏq restoran xaritaga çiqmaydi (taxminiy nuqta qŏyilmaydi).
   */
  const mapRestaurants = useMemo(() => groups.map((g) => {
    const r = freshRest[g.restaurant.id] || allRestaurants.find((x) => String(x.id || x._id) === String(g.restaurant.id));
    const lat = Number(r?.lat); const lng = Number(r?.lng);
    return Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0)
      ? { id: g.restaurant.id, name: r.name || g.restaurant.name, lat, lng } : null;
  }).filter(Boolean), [groups, freshRest, allRestaurants]);

  // ===== HISOB-KITOB =====
  // Har restoran uçun alohida: yetkaziş, xizmat haqi, minimal summa.
  // Mantiq serverdagi bilan bir xil (lib/pricing.js ↔ orderPricing.js)
  const pricing = useMemo(() => {
    const perRestaurant = groups.map((g) => {
      const sub = g.subtotal ?? g.items.reduce((s, it) => s + it.unitPrice * it.quantity, 0);

      /*
       * Jonli ma'lumot USTUN, nusxa esa zaxira: sŏrov hali
       * kelmagan yoki tarmoq yiqilgan bŏlsa ham savat
       * işlayveradi, faqat eski şartlar bilan.
       */
      const live = freshRest[g.restaurant.id];
      const rest = live ? { ...g.restaurant, ...live } : g.restaurant;
      return {
        restaurant: rest,
        subtotal: sub,
        /*
         * Server hisobi USTUN — u masofani aniq biladi va
         * kilometr rejimida narxni şuña qarab hisoblaydi.
         * Server javobi yŏq bŏlsa mahalliy taxmin kŏrsatiladi
         * (server bergan masofa bŏlsa, u ham hisobga olinadi).
         */
        deliveryFee: quotes[rest.id]?.deliveryAvailable
          ? quotes[rest.id].deliveryPrice
          : calcDeliveryFee(sub, rest, isPickup, quotes[rest.id]?.distanceKm ?? null),
        quote: quotes[rest.id] || null,
        serviceFee: calcServiceFee(sub, rest),
        pickupDiscount: calcPickupDiscount(sub, rest, isPickup),
        minCheck: checkMinOrder(sub, rest, isPickup),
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

    // Yetkaziş radiusidan taşqarida qolganlar.
    // Server quote'ida deliveryAvailable=false bŏlsa — şu manzilga
    // yetkazib bŏlmaydi. Olib ketişda tekshirilmaydi.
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
        && outOfRange.length === 0,
    };
  }, [groups, isPickup, timingMode, quotes, freshRest]);

  // Bepul yetkazişgaça qolgan eñ kiçik summa
  const gapToFree = useMemo(() => {
    const gaps = pricing.perRestaurant
      .map((r) => r.freeGap)
      .filter((g) => g !== null && g > 0);
    return gaps.length ? Math.min(...gaps) : 0;
  }, [pricing]);

  // LokmaGo sovğa-bonusi (masalan 100 000 sŏmdan 1 l Coca-Cola): server hisoblaydi, mijoz kŏradi
  const giftQuote = useGiftQuote(pricing.perRestaurant, isPickup, paymentMethod);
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
  // "taxminan 20–35 daqiqa": eñ sekin restoran bŏyiça (etaLabel bilan bir xil mantiq)
  const etaHi = deliveryMinutes;
  const etaLo = Math.min(
    groups.length ? Math.max(...groups.map((g) => g.restaurant.deliveryMin ?? 25)) : 25,
    etaHi,
  );

  // Belgilañan vaqt uçun slotlar (30 daqiqalik oraliq, 8 soatgaça)
  const timeSlots = useMemo(() => {
    const slots = [];
    const start = new Date(Date.now() + (isPickup ? prepMinutes : deliveryMinutes) * 60_000);
    // Keyiñi yarim soatlikka yaxlitlaymiz
    start.setMinutes(start.getMinutes() > 30 ? 60 : 30, 0, 0);
    for (let i = 0; i < 16; i++) {
      const d = new Date(start.getTime() + i * 30 * 60_000);
      slots.push({ value: d.toISOString(), label: fmtClock(d) });
    }
    return slots;
  }, [isPickup, prepMinutes, deliveryMinutes]);
  // Yetkaziş vaqti (barcha restoranlar ичida eñ keñi)
  const etaText = (() => {
    if (groups.length === 0) return '';
    const min = Math.min(...groups.map((g) => g.restaurant.deliveryMin ?? 25));
    const max = Math.max(...groups.map((g) => g.restaurant.deliveryMax ?? 40));
    return `${min}–${max} daq`;
  })();

  // Savatni tozalaş (tasdiq bilan)
  const confirmClear = () => {
    haptic();
    if (window.confirm(t('clearCartConfirm'))) {
      useCart.getState().clear();
    }
  };

  /*
   * ═══ BONUS HOZIRÇA ŎÇIRILGAN ═══
   *
   * LokmaGŏda bonus tizimi hali yŏq va SERVER uni qŏllamaydi
   * (yangi moliyaviy model bonusni bilmaydi — buyurtma tŏliq
   * narxda yaratiladi).
   *
   * Agar bu yerda bonus ayirilsa, mijoz ekranda KAMROQ summa
   * kŏrib, aslida TŎLIQ summa tŏlardi — eñ yomon xatolardan
   * biri. Şuniñ uçun mijoz tomonda ham 0.
   *
   * Bonus qŏşilganda: serverda `finance` ga bonus maydonlari
   * kiritilgaç, bu yerdagi hisob ham tiklanadi.
   */
  const bonusApplied = 0;
  const total = orderSum;
  const savedAddress = user.addresses.find((a) => a.id === user.defaultAddressId) ?? user.addresses[0];
  /*
   * YETKAZIŞ MANZILI: bir martalik "Hozirgi joyim" tanlañan bŏlsa — ŏşa (faqat şu buyurtma uçun), aks holda saqlañan manzil.
   * Quyidagi hamma narsa (narx, blok, yuboriş) şu manzil bilan ishlaydi. Bir martalik manzil `user.addresses` ga
   * HEÇ QAÇON qŏşilmaydi va saqlangan-manzil funksiyalariga (update/setDefault/add) berilmaydi.
   */
  const selectedAddress = oneTimeAddress ?? savedAddress;
  /*
   * Tanlañan manzilda xarita nuqtasi (lat/lng) yŏqmi — faqat yetkazishda.
   * Manzil maydoni şu bilan ogohlantiriş kŏrsatadi va buyurtma
   * bosilganda (handlePlaceOrder / confirmAndSubmit) yŏl berilmaydi.
   */
  const needsPoint = !isPickup && Boolean(selectedAddress) && !hasValidCoords(selectedAddress);


  /*
   * ═══ SAVAT IMZOSI ═══
   *
   * XATO TUZATILDI: narx sŏrovi faqat `groups.length` ŏzgarganda
   * qayta yuborilardi — ya'ni RESTORANLAR SONI ŏzgarganda.
   * Mijoz savatga yana bitta tort qŏşsa yoki sonini oşirsa,
   * summa ŏzgarsa ham sŏrov qayta ketmasdi va server bepul
   * yetkaziş çegarasini eski summa bŏyiça hisoblab turardi.
   * Faqat sahifani yañilaganda tŏğrilanardi.
   *
   * Imzoda restoran va uniñ summasi bor — summa ŏzgarişi
   * bilan sŏrov qayta yuboriladi.
   */
  const cartSignature = groups
    .map((g) => `${g.restaurant.id}:${g.subtotal ?? 0}`)
    .join('|');
  // Narx sŏrovi şu kalit uçun (bŏsh = sŏrov yŏq: olib ketiş yoki nuqtasiz manzil)
  const quoteKey = isPickup || !hasValidCoords(selectedAddress)
    ? ''
    : `${Number(selectedAddress.lat)},${Number(selectedAddress.lng)}|${cartSignature}`;

  /*
   * Tasdiqlaş oynasiniñ 2-qadami (manzil) nima uçun "Ha, şu manzilga"
   * ni bloklaşi kerakligi:
   *   no_point     — manzilda xarita nuqtasi yŏq;
   *   calculating  — narx hali ŞU manzil uçun hisoblanmagan (manzil
   *                  almaştirilgan zahoti eski narx bilan yuborilmasin);
   *   out_of_range — server: bu manzilga yetkazib bŏlmaydi.
   * null — davom etiş mumkin.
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

  // Manzil yoki savat ŏzgarganda yetkaziş narxi serverdan
  // qayta sŏraladi (masofaga qarab hisoblanadi).
  useEffect(() => {
    if (isPickup || !selectedAddress?.lat || !selectedAddress?.lng) {
      setQuotes({});
      setQuotesKey('');
      return;
    }
    const keyForThisRequest = quoteKey;

    const ids = groups.map((g) => g.restaurant.id).filter(Boolean);
    if (!ids.length) return;

    let cancelled = false;
    setQuoteLoading(true);
    Promise.all(
      ids.map((id) =>
        api.getDeliveryQuote(
          id, selectedAddress.lat, selectedAddress.lng,
          // Bepul yetkaziş çegarasi server tomonda qŏllanişi uçun
          groups.find((g) => g.restaurant.id === id)?.subtotal || 0,
        )
          .then((q) => [id, q])
          .catch(() => [id, null]),
      ),
    )
      .then((pairs) => {
        if (cancelled) return;
        setQuotes(Object.fromEntries(pairs.filter(([, q]) => q)));
        setQuotesKey(keyForThisRequest);
      })
      .finally(() => { if (!cancelled) setQuoteLoading(false); });

    // Manzil tez ŏzgarsa eski javob yañisini bosib ketmasin
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAddress?.lat, selectedAddress?.lng, isPickup, cartSignature]);

  /*
   * ═══ TAKRORIY YUBORIŞDAN QULF ═══
   * React holati darhol yañilanmaydi — tez ikki marta bosilsa
   * `paying` hali false bŏlib turib, ikkita buyurtma
   * yaratilişi mumkin edi. ref sinxron ŏzgaradi, şuniñ
   * uçun ikkinçi bosiş şu yerda tŏxtaydi.
   *
   * DIQQAT — JOYLAŞUVI MUHIM.
   * Bu qator pastdagi `if (items.length === 0) return` dan
   * KEYIN turgan edi va aynan şu React #300 xatosini
   * keltirib çiqargan: savat bŏşaganda komponent oldinroq
   * qaytadi, hook esa chaqirilmaydi. React çaqirilgan
   * hooklar sonini har renderda soliştiradi va farq
   * bŏlsa butun daraxtni yiqitadi.
   *
   * Qoida: BARÇA hooklar har qanday şartli return'dan
   * OLDIN çaqirilişi shart.
   */
  const submitLock = useRef(false);

  if (items.length === 0) {
    return (
      <div className="app-shell cart-empty">
        <Icon name="bag" size={48} color="var(--muted)" />
        <div className="cart-empty__title">{t('cartEmpty')}</div>
        <p className="cart-empty__hint">{t('cartEmptyHint')}</p>
        <button onClick={() => navigate('/')} className="btn-primary">{t('allRestaurants')}</button>
        {/*
          Savat bŏş bŏlsa ham (masalan mijoz qŏlda
          tozalagan), eski tŏlanmagan buyurtma bŏlişi mumkin —
          bu ma'lumot yŏqolib ketmasligi kerak.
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
   * Mijozga nima yetişmayotganini aytadi va uni ŞU ZAHOTI tŏğri
   * oynaga olib boradi (savatga qaytiş şart emas):
   *   • boşqa nuqtali manzil bor — manzillar rŏyxati (1 bosişda tanlaydi);
   *   • yŏq — tŏğridan-tŏğri xaritadan qŏşiş oqimi.
   * Xabar oynadan OLDIN kŏrsatiladi (oyna savatni yopib qŏyadi).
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
   * "Tŏlov summasi" bosilganda TARTIB: 1) KIRIŞ (rŏyxatdan ŏtiş), 2) manzil, 3) telefon, 4) obuna, 5) tasdiq.
   *
   * ILGARI avval manzil sŏralardi — yañi mijoz heç narsa bilmay turib xaritadan manzil tanlaşga majbur bŏlardi,
   * keyin esa baribir kiriş sŏrardi. Endi mehmon AVVAL bir bosişda kiradi; serverda manzillari bor mijoz
   * (avval buyurtma bergan) manzil sŏralmasdan davom etadi, yŏq bŏlsa — ŞUNDAN KEYIN sŏraladi.
   *
   * Kirişdan keyin store (manzillar, telefon) yañilanadi, lekin bu funksiyaniñ yopilgan `selectedAddress` va h.k.
   * eski qiymatlarda qoladi — şuniñ uçun kiriş tugagaç funksiya YAÑI holat bilan QAYTA çaqiriladi
   * (placeOrderRef: har renderda eñ sŏñgi versiya).
   */
  async function handlePlaceOrder() {
    if (!getAuthToken()) {
      setPendingIntent({ type: 'order', returnPath: '/cart' });
      const authed = await ensureAuth({ reason: 'order' });
      if (!authed) { clearPendingIntent(); return; }
      setTimeout(() => placeOrderRef.current?.(), 150); // React yañi holatni (manzil/telefon) çizib bŏlsin
      return;
    }
    // Manzil faqat yetkazişda majburiy
    if (!isPickup && !selectedAddress) { setShowAddressSheet(true); return; }
    /*
     * YETKAZIŞDA XARITA NUQTASI MAJBURIY: manzil matni bor, lekin
     * lat/lng yŏq bŏlsa (masalan Profil'dagi matnli forma orqali
     * saqlañan) buyurtma berilmaydi — aks holda kuryerga nuqta
     * yetib bormaydi va per-km yetkaziş narxi 0 bŏlib qoladi.
     * placeOrder'ga UMUMAN kirmaymiz. Olib ketişda talab qilinmaydi.
     */
    if (!isPickup && !hasValidCoords(selectedAddress)) { promptAddressPoint(); return; }
    if (!user.phone) { setPhoneDraft(''); setShowPhoneEdit(true); return; }
    // Belgilañan vaqt tanlanmagan bŏlsa — birinçi slotni olamiz
    if (timingMode === 'scheduled' && !scheduledFor && timeSlots.length) {
      setScheduledFor(timeSlots[0].value);
    }

    /*
     * PHASE 3: auth/obuna faqat ŞU YERDA, YAKUNIY qadam sifatida
     * tekşiriladi — manzil/telefon YUQORIDA ALLAQAÇON hal
     * qiliñan (ular guest holatida ham local işlaydi, audit
     * tasdiqlagan). Guest foydalanuvçi savatga taom qŏşa oladi,
     * manzil/telefon kirita oladi — faqat ENDI, "Buyurtma beriş"
     * bosilganda, agar hali autentifikatsiya qilinmagan bŏlsa,
     * AuthGateModal ochiladi.
     *
     * pendingIntent — faqat KUTILMAGAN reload/remount fallback
     * signali (pendingIntent.js spetsifikatsiyasi, 24-band). Normal
     * holatda (modal joyida oçiladi, komponent unmount bŏlmaydi)
     * bu deyarli heç qaçon ŏqilmaydi — faqat yozib qŏyiladi va
     * muvaffaqiyatli/bekor qiliñan holatda darhol tozalanadi.
     */
    setPendingIntent({ type: 'order', returnPath: '/cart' });

    const authed = await ensureAuth();
    if (!authed) { clearPendingIntent(); return; }

    const subscribed = await ensureSubscription();
    if (!subscribed) { clearPendingIntent(); return; }

    /*
     * Bu yerda ENDI tŏğridan-tŏğri yubormaymiz — avval
     * SŎÑGI TEKŞIRUV modali oçiladi (OrderConfirmModal).
     * Haqiqiy yuboriş confirmAndSubmit() da, mijoz "Ha,
     * yuboriş" bosgandan keyin bŏladi.
     */
    setShowConfirm(true);
  }

  placeOrderRef.current = handlePlaceOrder; // kirişdan keyin eñ sŏñgi (yangi holatli) versiya çaqiriladi

  function confirmAndSubmit(opts) {
    if (submitLock.current) return;
    // «Qayerga yetkazamiz?» da mijoz uzoq saqlañan manzilni ŏzi tasdiqlaganmi (onClick hodisasi emas, obyekt keladi)
    const farConfirmed = opts?.farConfirmed === true;

    /*
     * YAKUNIY HIMOYA: placeOrder aynan şu yerdan chaqiriladi.
     * handlePlaceOrder'dagi tekşiruvdan keyin auth/obuna qadamlari
     * (guest manzillari serverga sinxronlanişi mumkin) manzilni
     * ŏzgartirib yuborgan bŏlişi mumkin — şuniñ uçun yuborişdan
     * oldin yana bir bor. Qulf (submitLock) hali ŎRNATILMAGAN.
     */
    if (!isPickup && (!selectedAddress || !hasValidCoords(selectedAddress))) {
      setShowConfirm(false);
      if (!selectedAddress) setShowAddressSheet(true);
      else promptAddressPoint();
      return;
    }
    /*
     * Manzil almaştirilgan bŏlsa narx ŞU manzil uçun hisoblanmagunça
     * (yoki manzil radiusdan taşqarida bŏlsa) YUBORMAYMIZ. Tugma bu
     * holatda ŏçiq turadi; bu — poyga holatiga qarşi oxirgi qulf.
     * submitLock ŎRNATILMAGAN — mijoz kutib, qayta bosa oladi.
     */
    if (!isPickup && addressBlock) return;

    /*
     * OXIRGI HIMOYA: yuboriş oldidan provayder yana bir bor
     * tekshiriladi. Yuqoridagi useEffect odatda buni allaqaçon
     * hal qilgan bŏladi, lekin poyga holati bŏlişi mumkin —
     * mijoz rŏyxat yuklanib bŏlguniça tugmani bosib ulgursa.
     * Bu tekşiruvsiz serverga ulanmagan şlyuz nomi ketib,
     * mijoz "... hali ulanmagan" xatosini olardi.
     */
    if (paymentMethod !== 'cash' && !providers.some((p) => p.name === paymentMethod)) {
      if (providers.length) {
        setPaymentMethod(providers[0].name);
        return; // keyiñi bosişda tŏğri provayder bilan ketadi
      }
      setPaymentMethod('cash');
      alert(t('cardPaymentUnavailable'));
      return;
    }

    // Naqd ŏçirilgan mijoz — sababini kŏrsatamiz (server baribir rad etardi)
    if (paymentMethod === 'cash' && cashBlock) {
      setShowConfirm(false);
      setCashLockedOpen(true);
      return;
    }

    submitLock.current = true;

    /*
     * MODAL ENDI DARHOL YOPILMAYDI.
     *
     * ILGARI: setShowConfirm(false) birinçi qator edi. Modal
     * kŏzdan yŏqolardi, uniñ `submitting` holati esa heç
     * qaçon kŏrinmasdi. Mijoz uçun manzara şunday edi:
     * "Ha, yuboriş" bosdim -> oyna yopildi -> bir neça soniya
     * HEÇ NARSA -> keyin birdan Click sahifasi. "Bosildimi
     * yoki yŏqmi?" degan şubha aynan şundan edi.
     *
     * ENDI: modal oçiq qoladi, tugma "Yuborilmoqda..." ga
     * ŏtadi va bloklanadi. Mijoz jarayonni kŏrib turadi.
     * Modal faqat natija ma'lum bŏlgandan keyin yopiladi.
     */
    setPaying(true);
    setLastPaymentMethod(paymentMethod);
    const addrFields = isPickup ? { label: '', note: '' } : orderAddressFields(selectedAddress, { onceTitle: t('onceChip') });
    const addrLabel = addrFields.label;
    const paymentLabel = paymentMethod === 'cash'
      ? t('cash')
      : (PROVIDER_LABEL[paymentMethod] || t('cash'));
    // Backendga yuboradi (async). Xato bŏlsa ham local rejim ishlaydi.
    placeOrder(groups, total, addrLabel, paymentLabel, paymentMethod, user.phone, bonusApplied, {
      fulfillment,
      timingMode,
      scheduledFor: timingMode === 'scheduled' ? (scheduledFor || timeSlots[0]?.value) : undefined,
      // Yetkaziş nuqtasi — kuryer xaritada kŏradi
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
       * Qurilma qayerda ekani (YANGI GPS nuqta ≤ 15 daqiqa) — server yetkaziş manzili bilan masofani hisoblab buyurtmaga yozadi,
       * restoran "mijoz manzildan 8 km uzoqda" belgisini kŏradi. Bir martalik manzilni mijoz ŏzi tanlagan — bu ham tasdiq.
       */
      ...(!isPickup ? buildDeviceFields({ fix: useDeviceLocation.getState().fix, confirmedFar: farConfirmed || Boolean(oneTimeAddress) }) : {}),
    })
      .then(async (created) => {
        /*
         * Order sŏrovi MUVAFFAQIYATLI yuborildi (cash yoki karta,
         * ikkalasi ham şu blok içida) — checkout "niyati" endi
         * bajarildi, pendingIntent kerak emas. Xato holatida
         * ATAYLAB tozalanmaydi (pastga qarañ, 17-band: pendingIntent
         * order yaratiş uçun avtoritet emas, TTL ŏzi tozalaydi).
         */
        clearPendingIntent();
        // Bir martalik manzil faqat şu buyurtma uçun edi: keyiñi buyurtmada avtomatik tanlanmasin (xato bŏlsa — qoladi, qayta uriniş mumkin)
        clearOneTime();

        // NAQD — buyurtma darhol restoraña boradi
        if (paymentMethod === 'cash') {
          useCart.getState().clear();
          setPaying(false);
          setShowConfirm(false);
          submitLock.current = false;
          navigate('/orders');
          return;
        }

        /*
         * KARTA — buyurtma "tŏlov kutilmoqda" holatida
         * yaratildi, restoraña hali KŎRINMAYDI.
         *
         * ═══ SAVAT ENDI DARHOL TOZALANMAYDI ═══
         *
         * ILGARI: Click havolasi olinişi bilanoq savat
         * tozalanardi va mijoz "Buyurtmalar" sahifasiga
         * yŏnaltirilardi — pul hali yeçilmagan bŏlsa ham!
         * Mijoz Click'dan tŏlamasdan orqaga qaytsa: savati
         * yŏq, buyurtma "qabul qilindi" bŏlib kŏrinardi
         * (store/orders.js dagi eski xato bilan birga), holbuki
         * na pul yeçilgan, na buyurtma restoraña çiqqan edi.
         *
         * ENDI: savat SAQLANADI. orderId localStorage'ga
         * yoziladi (lib/pendingPayment.js). Mijoz Click'dan
         * qaytganda, CartPage qayta oçilganda serverdan
         * HAQIQIY holat sŏraladi (pastdagi useEffect) — faqat
         * isPaid:true bŏlsagina savat tozalanadi va buyurtma
         * faol qilinadi.
         */
        const orderId = created?.orderId;

        if (!orderId) {
          // Buyurtma ID kelmadi — tŏlovni boşlab bŏlmaydi.
          // Savat saqlanadi, mijoz qayta urinişi mumkin.
          setPaying(false);
          setShowConfirm(false);
          submitLock.current = false;
          alert(t('orderCreatedPaymentFailed'));
          return;
        }

        try {
          const { url } = await api.getPaymentLink(orderId, paymentMethod);

          savePendingPayment(orderId, paymentMethod);

          /*
           * Tartib MUHIM: avval havola oçiladi, keyin holat
           * tozalanadi. Aks holda tugma bir lahzaga oddiy
           * holatiga qaytib, "heç narsa bŏlmadi" taassuroti
           * berardi.
           */
          setPayUrl(url);
          setPaying(false);
          setShowConfirm(false);
          submitLock.current = false;

          /*
           * NAVIGATE QILINMAYDI. Mijoz CartPage'da qoladi —
           * Telegram `openLink` WebApp'ni yopmaydi, orqa fonda
           * oçiq turadi. Click'dan "orqaga" qaytganda mijoz
           * xuddi şu sahifani, xuddi şu savatni kŏradi.
           * Sahifa pastdagi useEffect orqali tŏlov holatini
           * ŏzi kuzatib boşlaydi (pollingCheck).
           */
        } catch (e) {
          // Tŏlov havolasi olinmadi — savat SAQLANADI.
          // Buyurtma 'awaiting_payment' holatida qoladi va
          // restoraña kŏrinmaydi. Mijoz qayta urinişi mumkin.
          setPaying(false);
          setShowConfirm(false);
          submitLock.current = false;
          alert(
            (e.message && e.message !== 'STALE_CART_ID' ? e.message : t('paymentConnectionFailed'))
            + '\n\n' + t('cartSavedRetryOrCash'),
          );
        }
      })
      .catch((e) => {
        // Buyurtma YARATILMADI — savat saqlanadi, mijoz
        // taomlarini yŏqotmaydi va qayta urinişi mumkin.
        setPaying(false);
        setShowConfirm(false);
        submitLock.current = false;
        // Admin naqdni hozirgina ŏçirgan (ilova eski ma'lumotda edi) — qulflaymiz va sababini kŏrsatamiz
        if (e?.code === 'CUSTOMER_CASH_DISABLED') {
          updateUser({ cashDisabled: { active: true, reason: e.data?.reason || '', at: e.data?.at || null } });
          if (providers.length) setPaymentMethod(providers[0].name);
          setCashLockedOpen(true);
          return;
        }
        if (e?.code === 'USER_BLOCKED') return; // butun ekranli "bloklañan" oynasi oçiladi
        alert(
          (e?.message === 'STALE_CART_ID' ? t('staleCartError') : (e?.message || t('orderNotSent')))
          + '\n\n' + t('cartSavedRetry'),
        );
      });
  }

  function savePhone() {
    updateUser({ phone: phoneDraft });
    syncPhoneToServer(phoneDraft); // hisobga ham (bir marta; buyurtmani tŏxtatmaydi)
    setShowPhoneEdit(false);
  }

  return (
    <div className="app-shell cart">
      <header className="cart-header">
        <button onClick={goBack} aria-label={t('back')} className="cart-header__btn">
          <Icon name="arrowLeft" size={21} color="var(--ink)" />
        </button> 

        {/* Sarlavha ŏrniga foydali ma'lumot: vaqt va muassasa */}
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
        Eski tŏlanmagan buyurtma — mijoz Click'dan tŏlamasdan
        qaytgan bŏlişi mumkin. Savat SAQLAÑAN (endi darhol
        tozalanmaydi), lekin mijoz nima bŏlganini bilişi kerak:
        yo eski tŏlovni davom ettiradi, yo undan voz keçib
        yañisini beradi.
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
        </div>
      ))}

      {/*
        ═══ BUYURTMA BŎLIMLARI — yañi dizayn (CheckoutParts.jsx / CheckoutSections.css) ═══
        Faqat KŎRINIŞ ŏzgargan: holat, şartlar va bosiş mantiqi avvalgidek.
      */}

      {/* Buyurtma turi — kuryer yoki ŏzim olib ketaman */}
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

        {/* Yetkaziş mavjud emasligi haqida aniq ogohlantiriş */}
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

      {/* Qaçon — hozir yoki belgilañan vaqt */}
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

      {/* Manzil — faqat yetkazişda */}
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
                  /* Bir martalik: saqlañan manzilga qaytiş (saqlangan manzil tahrirlaş oynasi uña mos EMAS); saqlañani yŏq bŏlsa — tugma yŏq */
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
                  /* Xarita: tanlañan manzilni xaritada kŏrish/nuqtasini tŏğrilaş (mavjud AddressEditSheet) */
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

      {/* Olib ketiş manzili — restoran qayerdan olinadi */}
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

      {/* Boğlaniş — telefon */}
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
          onPickCard={() => { if (providers.length) setPaymentMethod(providers[0].name); setCashLockedOpen(false); }}
        />
      )}

      {/* Tŏlov */}
      <CoCard icon="wallet" title={t('paymentLabel')}>
        <div className="co-grid2">
          {/*
            Restoran naqdni qabul qilmasa tugma KŎRSATILMAYDI —
            mijoz tanlab, keyin serverda rad javobini olmasin.
          */}
          {cashAllowed && (cashBlock ? (
            <CoOption
              testId="co-pay-cash"
              locked
              active={false}
              onClick={() => { haptic(); setCashLockedOpen(true); }}
              media={<CashArt />}
              title={t('cash')}
              sub={t('cashLockedSub')}
            />
          ) : (
            <CoOption
              testId="co-pay-cash"
              active={paymentMethod === 'cash'}
              onClick={() => { haptic(); setPaymentMethod('cash'); }}
              media={<CashArt />}
              title={t('cash')}
              sub={t('cashSub')}
            />
          ))}

          <CoOption
            testId="co-pay-card"
            active={isCard}
            disabled={!onlineAvailable}
            onClick={pickCardProvider}
            media={<CardArt />}
            title={t('byCard')}
            sub={CARD_PAYMENT_ENABLED ? t('cardSub') : t('cardTemporarilyOffShort')}
          />
        </div>

        {/*
          Onlayn tŏlov mavjud emasligini tushuntiramiz.

          IKKI XIL SABAB, IKKI XIL XABAR:
          • providersFailed — serverga ulanib bŏlmadi. Karta
            aslida işlayotgan bŏlişi mumkin, şunçaki
            rŏyxatni ololmadik. Mijozga "ulanib bŏlmadi" deb
            aytiş tŏğri (ilgari bu holat "karta mavjud emas"
            deb kŏrsatilardi — çalğituvçi edi).
          • aks holda — heç qanday şlyuz ulanmagan, naqd qoladi.
        */}
        {!onlineAvailable && (
          <p className="cart-payment__note">
            {!CARD_PAYMENT_ENABLED ? t('cardTemporarilyOff') : providersFailed ? t('paymentConnectionFailed') : t('cardPaymentUnavailable')}
          </p>
        )}

        {/*
          Qaysi tizim orqali — IKKITADAN KŎP provayder ulañan
          bŏlsagina kŏrsatiladi. Bitta bŏlsa tanlov ma'nosiz
          (u allaqaçon avtomatik tanlañan, pickCardProvider),
          şuniñ uçun mijozga ortiqça qadam kŏrsatilmaydi.
        */}
        {isCard && providers.length > 1 && (
          <div className="co-providers">
            {providers.map((p) => (
              <button
                key={p.name}
                type="button"
                onClick={() => { haptic(); setPaymentMethod(p.name); }}
                className={`co-provider ${paymentMethod === p.name ? 'is-active' : ''}`}
              >
                {PROVIDER_LABEL[p.name] || p.name}
              </button>
            ))}
          </div>
        )}
      </CoCard>

      {/* Qŏşimça tavsiya — "Heç narsani unutmadiñizmi?" */}
      <CartUpsell groups={groups} />

      {/*
        Bonus tugmasi hozirça KŎRSATILMAYDI: server bonusni
        qŏllamaydi, şuniñ uçun uni taklif qiliş mijozni
        chalğitadi. Balans ŏz joyida saqlanadi — bonus tizimi
        yoqilganda tugma qaytadi.
      */}
      {false && bonusBalance > 0 && (
        <button onClick={() => setUseBonus((v) => !v)} className={`cart-bonus ${useBonus ? 'is-active' : ''}`}>
          <div className="cart-bonus__left">
            <Icon name="gift" size={20} color={useBonus ? 'var(--success)' : 'var(--brand)'} />
            <div>
              <div className="cart-bonus__title">{t('payWithBonus')}</div>
              <div className="cart-bonus__balance">{t('availableAmount')}: {formatSom(bonusBalance)}</div>
            </div>
          </div>
          <div className={`cart-bonus__toggle ${useBonus ? 'is-on' : ''}`}>
            <div className="cart-bonus__knob" />
          </div>
        </button>
      )}

      {/* LokmaGo sovğa-bonusi: oliñan sovğa yoki "yana X sŏm" */}
      <GiftBonusBanner perRestaurant={pricing.perRestaurant} quote={giftQuote} />

      {/* Hisob */}
      <div className="cart-section-label">{t('accountLabel')}</div>
      <div className="cart-summary">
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
        {/* Olib ketiş çegirmasi — mijoz nima uçun arzonlaganini
            kŏrişi kerak, aks holda summa tuşunarsiz ŏzgaradi */}
        {pricing.pickupDiscount > 0 && (
          <div className="cart-summary__row cart-summary__row--bonus">
            <span>{t('pickupDiscountLabel')}</span>
            <span>−{formatSom(pricing.pickupDiscount)}</span>
          </div>
        )}
        {bonusApplied > 0 && (
          <div className="cart-summary__row cart-summary__row--bonus">
            <span>{t('bonusDiscountLabel')}</span>
            <span>−{formatSom(bonusApplied)}</span>
          </div>
        )}
        <div className="cart-summary__total">
          <span>{t('total')}</span>
          <span>{formatSom(total)}</span>
        </div>
      </div>

      <div style={{ flex: 1 }} />

      <div className="cart-footer">
        {/* Yetkaziş qatori */}
        <div className="cart-footer__delivery">
          <Icon
            name="truck"
            size={18}
            color={pricing.deliveryFee === 0 ? 'var(--success)' : 'var(--muted)'}
          />
          <span className={pricing.deliveryFee === 0 ? 'is-free' : ''}>
            {isPickup
              ? t('youWillPickup')
              : pricing.deliveryFee === 0
                ? t('freeDelivery')
                : `${t('delivery')} · ${formatSom(pricing.deliveryFee)}`}
          </span>
          <span className="cart-footer__eta">{etaText}</span>
        </div>

        {/* Bepul yetkazişgaça qolgan summa */}
        {gapToFree > 0 && (
          <div className="cart-footer__gap">
            {t('gapToFreeText')} <b>{formatSom(gapToFree)}</b> {t('gapToFreeSuffix')}
          </div>
        )}

        {/* Yetkaziş radiusidan taşqarida */}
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
          Tŏlov tugmasi (soni + summa). Eski tŏlanmagan
          buyurtma bŏlsa ŎÇIRILADI — mijoz avval yuqoridagi
          eslatmadan uni hal qilişi kerak (davom ettiriş yoki
          bekor qiliş). Aks holda ikkita parallel buyurtma
          paydo bŏlişi mumkin edi.
        */}
        <button
          onClick={handlePlaceOrder}
          className={`cart-paybtn${paying ? ' is-loading' : ''}`}
          disabled={paying || !pricing.canOrder || pendingCheck?.unpaid}
        >
          <span className="cart-paybtn__count">{itemCount}</span>
          <span className="cart-paybtn__label">{paying ? t('loading') : t('payTotal')}</span>
          <span className="cart-paybtn__sum">{formatSom(total)}</span>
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

      {/* Yañi manzil qŏşiş oqimi (joylashuv → qidiruv → tafsilotlar) */}
      {showAddressFlow && (
        <AddressFlow
          onSave={(addr) => { clearOneTime(); addAddress(addr); }}
          onClose={() => setShowAddressFlow(false)}
        />
      )}

      {/* Hozirgi joyimga yetkaziş — mustaqil oyna (saqlangan manzili yŏq mijoz ham buyurtma bera oladi) */}
      {showOnceSheet && (
        <CurrentLocationSheet
          restaurants={mapRestaurants}
          initial={oneTimeAddress}
          onConfirm={(addr) => { setOneTime(addr); setShowOnceSheet(false); }}
          onClose={() => setShowOnceSheet(false)}
        />
      )}

      {/* Tanlañan manzilni tahrirlaş (tasdiqlash qadamidan) */}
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
            {/* Ixtiyoriy: raqamni Telegram orqali ulaşiş — yoziş şart emas, raqam hisobga tasdiqlanadi */}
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

      {/* SŎÑGI TEKŞIRUV — çek kŏrinişida, oñli tasdiqlaş */}
      {payUrl && (
        <PaymentRedirectSheet
          url={payUrl}
          provider={pendingCheck?.provider || paymentMethod}
          onClose={() => setPayUrl(null)}
        />
      )}

      {showConfirm && (
        <OrderConfirmModal
          groups={groups}
          pricing={pricing}
          total={total}
          submitting={paying}
          onClose={() => setShowConfirm(false)}
          onConfirm={confirmAndSubmit}
          // Yetkazişda 2-qadam: "Şu manzilga yetkazamizmi?"
          address={isPickup ? null : selectedAddress}
          addressBlock={addressBlock}
          onChooseAddress={() => setShowAddressSheet(true)}
          onEditAddress={() => setShowAddressEdit(true)}
          onUseOneTime={setOneTime}
          onClearOneTime={clearOneTime}
          hasSavedAddress={Boolean(savedAddress)}
          restaurants={mapRestaurants}
        />
      )}
      {AuthGate}
      {SubscriptionGate}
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

// "Heç narsani unutmadiñizmi?" — savatдаgi restoran menyusидан tavsiya.
// Savatда bŏlmagan taomlarни kŏrsatadi (upsell).
function CartUpsell({ groups }) {
  const t = useT();
  const addItem = useCart((s) => s.addItem);
  const items = useCart((s) => s.items);
  const firstRestaurantId = groups[0]?.restaurant?.id;
  const { data: dishes = [] } = useDishes(firstRestaurantId);

  if (!firstRestaurantId || dishes.length === 0) return null;

  // Savatда bor taomlar ID'lari
  const inCartIds = new Set(items.map((i) => i.dish.id || i.dish._id));
  // Savatда yŏq, mavjud taomlar (eng kŏpi 6 ta)
  const suggestions = dishes
    .filter((d) => !inCartIds.has(d.id || d._id) && d.isAvailable !== false)
    .slice(0, 6);

  if (suggestions.length === 0) return null;

  const meta = groups[0].restaurant;
  const add = (dish) => {
    haptic();
    // Restoran meta'sini biriktiramiz (savat tŏğri işlaşi uçun)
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
 * "Tŏlov hali yakunlanmagan" eslatmasi.
 *
 * Mijoz Click sahifasidan tŏlamasdan qaytganda kŏrinadi.
 * Ikki çiqiş yŏli: tŏlovni DAVOM ETTIRIŞ (eski buyurtma
 * uçun yañi havola) yoki undan VOZ KEÇIŞ (savat saqlanadi,
 * yañi buyurtma bera oladi — eski awaiting_payment yozuv
 * serverda zararsiz osilib qoladi).
 */
/*
 * TŎLOVGA ŎTIŞ OYNASI.
 *
 * Havola allaqaçon tayyor. Bu oynaniñ yagona vazifasi —
 * oçişni MIJOZNIÑ ŎZ BOSIŞIGA boğlaş, çunki iOS
 * `openLink` ni faqat bosiş konteksti içida bajaradi
 * (batafsil: openPaymentUrl izohi).
 *
 * Qŏşimça foydasi: mijoz nima bŏlayotganini biladi va
 * Click'dan qaytganda şu oyna joyida turadi — savati ham,
 * buyurtmasi ham yŏqolmaydi.
 */
function PaymentRedirectSheet({ url, provider, onClose }) {
  const t = useT();
  useModalBackClose(true, onClose);
  const label = PROVIDER_LABEL[provider] || 'Click';
  return (
    <div className="ocm-overlay" onClick={onClose}>
      <div className="ocm-sheet ocm-sheet--compact" onClick={(e) => e.stopPropagation()}>
        <div className="ocm-handle" />
        <div className="ocm-head">
          <div className="ocm-head__icon"><Icon name="card" size={22} color="var(--brand)" /></div>
          <div className="ocm-head__title">{label}</div>
          <button onClick={onClose} className="ocm-close" aria-label={t('close')}>
            <Icon name="x" size={16} color="var(--muted)" />
          </button>
        </div>

        <p className="ocm-question">{t('paymentReadyHint')}</p>

        <div className="ocm-actions">
          <button onClick={onClose} className="ocm-btn ocm-btn--ghost">
            {t('backLabel')}
          </button>
          <button
            onClick={() => { haptic(); openPaymentUrl(url); }}
            className="ocm-btn ocm-btn--primary"
          >
            {t('goToPayment')}
          </button>
        </div>
      </div>
    </div>
  );
}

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
