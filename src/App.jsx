import { useEffect, useRef, useState, lazy, Suspense } from 'react';
import { HomeMemory } from '@/lib/lastHome';
import { ScrollMemory } from '@/lib/scrollMemory';
import { ResumeMemory } from '@/lib/resumeState';
import { BrowserRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/lib/queryClient';
import { startDeliveryLive } from '@/lib/deliveryLive';
import { setPaymeTester } from '@/config/features';
import { HomePage } from '@/pages/Home/HomePage'; // asosiy sahifa — darhol yuklanadi
// Qolgan sahifalar lazy — kerak bo'lganda yuklanadi (bundle kichrayadi, tez ochiladi)
const RestaurantPage = lazy(() => import('@/pages/Restaurant/RestaurantPage').then((m) => ({ default: m.RestaurantPage })));
const CartPage = lazy(() => import('@/pages/Cart/CartPage').then((m) => ({ default: m.CartPage })));
const OrderTrackPage = lazy(() => import('@/pages/OrderTrack/OrderTrackPage').then((m) => ({ default: m.OrderTrackPage })));
const OrdersPage = lazy(() => import('@/pages/Orders/OrdersPage').then((m) => ({ default: m.OrdersPage })));
const FoodPage = lazy(() => import('@/pages/Food/FoodPage').then((m) => ({ default: m.FoodPage })));
const FavoritesPage = lazy(() => import('@/pages/Favorites/FavoritesPage').then((m) => ({ default: m.FavoritesPage })));
const MyReservationsPage = lazy(() => import('@/pages/Reservation/MyReservationsPage').then((m) => ({ default: m.MyReservationsPage })));
const ReservationPage = lazy(() => import('@/pages/Reservation/ReservationPage').then((m) => ({ default: m.ReservationPage })));
const ProfilePage = lazy(() => import('@/pages/Profile/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const HelpPage = lazy(() => import('@/pages/Help/HelpPage').then((m) => ({ default: m.HelpPage })));
const PrivacyPage = lazy(() => import('@/pages/Legal/PrivacyPage').then((m) => ({ default: m.PrivacyPage })));
const SearchPage = lazy(() => import('@/pages/Search/SearchPage').then((m) => ({ default: m.SearchPage })));
const DiscoverDishesPage = lazy(() => import('@/pages/Discover/DiscoverDishesPage').then((m) => ({ default: m.DiscoverDishesPage })));
const MarketPage = lazy(() => import('@/pages/Market/MarketPage').then((m) => ({ default: m.MarketPage })));
const MarketProductsPage = lazy(() => import('@/pages/Market/MarketProductsPage').then((m) => ({ default: m.MarketProductsPage })));
// Lokma To'yxonalari — alohida sayt, Lokma ichida (iframe)
const WeddingsPage = lazy(() => import('@/pages/Weddings/WeddingsPage').then((m) => ({ default: m.WeddingsPage })));
import { useUser } from '@/store/user';
import { authenticateWithTelegram, getStartParam, isTelegramEnv, installGlobalTapHaptic } from '@/lib/telegram';
import { shouldShowLanding } from '@/lib/surface';
import LandingPage from '@/pages/Landing/LandingPage';
import { api, getAuthToken, hasRefreshToken, restoreSession } from '@/api';
import { joinUserRoom } from '@/lib/socket';
import { syncGuestAddresses } from '@/lib/syncGuestAddresses';
import { I18nProvider } from '@/i18n';
import { useActiveOrderSync } from '@/hooks/useActiveOrderSync';
import { ActiveOrderBadge } from '@/components/ActiveOrderBadge/ActiveOrderBadge';
import { SupportChat } from '@/components/SupportChat/SupportChat';
import { splashStatusBar } from '@/lib/statusBar';
import { Splash, PageMounted } from '@/components/Splash/Splash';
import { PromoModals } from '@/components/PromoModals/PromoModals';
import { AppUpdate } from '@/components/AppUpdate/AppUpdate';
import { PromoPush } from '@/components/PromoPush/PromoPush';
import { OrderLiveAlerts } from '@/components/OrderLive/OrderLiveAlerts';
import { useTelegramBack } from '@/hooks/useTelegramBack';
import { WeddingHost } from '@/components/WeddingHost/WeddingHost';
import { maybeAskContactOnce } from '@/lib/contactVerify';
import { BlockedGate } from '@/components/Restrictions/Restrictions';
import { initSectionTheme } from '@/store/section';
import { DISTRICT_SELECTOR_ENABLED } from '@/lib/districtFlags';
import { DistrictEngine } from '@/hooks/useDistrictEngine';
import { LocationPrompt } from '@/components/LocationPrompt/LocationPrompt';
import { NavHost } from '@/components/BottomNav/BottomNav';
import { isIOSDevice } from '@/components/BottomNav/liquidGlass';
import { installRepaintKick, scheduleRepaintKick } from '@/lib/repaintKick';


// Global suzuvchi elementlar (buyurtma nishoni + chat) — faqat
// bosh sahifada ko'rinadi, ichki sahifalarda (restoran, savat,
// bron, qidiruv va h.k.) umuman chiqmaydi.
function FloatingLayer() {
  useActiveOrderSync(); // faol buyurtmani tiklash + jonli holat (har sahifada, nishon uchun)
  const location = useLocation();
  const isHome = location.pathname === '/';
  // Yordam chati: Lokma Go bosh sahifasida VA Lokma Market sahifasida (bo'lim rangi/rasmi SupportChat ichida)
  const isMarketPage = location.pathname === '/market';
  return (
    <>
      {isHome && <ActiveOrderBadge />}
      {(isHome || isMarketPage) && <SupportChat />}
    </>
  );
}

// iOS: sahifa almashgach (orqaga ham) slayderlar oq qolmasin — lib/repaintKick.js
function RepaintKick() {
  const { pathname } = useLocation();
  useEffect(() => { if (isIOSDevice()) installRepaintKick(); }, []);
  useEffect(() => { if (isIOSDevice()) scheduleRepaintKick(); }, [pathname]);
  return null;
}

export default function App() {
  /*
   * PHASE 3 (Guest-First Auth): ilova endi HAR DOIM <AppInner />
   * ko'rsatadi — Telegram ichida ham, Safari'da ham, guest bo'lsa
   * ham. TelegramOnly (Login Widget) endi App darajasida BLOKLOVCHI
   * ekran sifatida ishlatilmaydi — u faqat AuthGateModal ichida
   * (order/booking submit vaqtida, useRequireAuth() orqali) chiqadi.
   * TelegramOnly.jsx fayli o'zi o'zgartirilmadi, faqat bu yerdan
   * chaqirilishi olib tashlandi.
   *
   * AVVAL (2-bosqich): brauzerda login qilinmagan bo'lsa <TelegramOnly />
   * to'liq ekranni bloklardi — Main Page'ni umuman ko'rsatmasdi.
   */
  const inTelegram = isTelegramEnv();
  // Oddiy brauzerdagi mehmon — kompaniya landingi (lib/surface.js). Ilova/Telegram/?app=1 — ilova.
  const landing = shouldShowLanding();

  /*
   * ═══ SESSIYANI TIKLASH (o'zgarishsiz — mavjud mexanizm) ═══
   *
   * accessToken sessionStorage'da saqlanadi — brauzer/tab
   * yopilganda o'chadi. Agar refreshToken localStorage'da bo'lsa
   * (oldin login qilingan bo'lsa), jimgina tiklaymiz. Bu YANGI
   * (hech qachon login qilmagan) guest uchun UMUMAN ishga
   * tushmaydi (hasRefreshToken()===false), shuning uchun ular
   * uchun Main Page HECH QANDAY kechikishsiz ochiladi.
   */
  const [restoring, setRestoring] = useState(
    () => !landing && !inTelegram && !getAuthToken() && hasRefreshToken(),
  );

  useEffect(() => {
    if (!restoring) return;
    let cancelled = false;
    restoreSession()
      .catch(() => { /* tiklab bo'lmadi — AppInner guest sifatida ochiladi */ })
      .finally(() => { if (!cancelled) setRestoring(false); });
    return () => { cancelled = true; };
  }, [restoring]);

  if (landing) return <LandingPage />;

  return (
    <I18nProvider>
      {restoring ? null : <AppInner authMode={inTelegram ? 'telegram' : 'web'} />}
    </I18nProvider>
  );
}

/*
 * Menyu tablari sahifalarining kodi ilova ochilgach FONDA oldindan yuklanadi (bo'sh vaqtda, ~3 s keyin):
 * tab bosilganda sahifa Telegram'dagidek DARHOL almashadi — tarmoqdan kod kutilmaydi (lazy bo'lib qoladi,
 * birinchi ochilish tezligiga ta'sir qilmaydi).
 */
function preloadTabPages() {
  const run = () => {
    import('@/pages/Search/SearchPage');
    import('@/pages/Orders/OrdersPage');
    import('@/pages/Profile/ProfilePage');
  };
  const idle = typeof window !== 'undefined' && window.requestIdleCallback;
  setTimeout(() => (idle ? idle(run, { timeout: 4000 }) : run()), 3000);
}

function AppInner({ authMode = 'telegram' }) {
  useEffect(() => { preloadTabPages(); }, []);
  useEffect(() => { installGlobalTapHaptic(); }, []);                // iOS/Android ilova: har tugma bosilganda tebranish
  useEffect(() => { startDeliveryLive(); }, []);        // kuryer smenasi / narx o'zgarsa narxlar jonli yangilanadi (lib/deliveryLive.js)
  const updateUser = useUser((s) => s.updateUser);
  const setAuthStatus = useUser((s) => s.setAuthStatus);

  // Splash faqat sessiya boshида bir marta (qayta yuklaшда emas)
  const [showSplash, setShowSplash] = useState(() => !sessionStorage.getItem('lokmago_splash_seen'));

  const finishSplash = () => {
    sessionStorage.setItem('lokmago_splash_seen', '1');
    setShowSplash(false);
  };

  // Joriy bo'lim (Lokma Go / Market) ranglari — sahifa yangilansa ham tiklanadi
  useEffect(() => { initSectionTheme(); }, [showSplash]);
  // Splashsiz ochilish (30 daqiqa ichida qaytish): native oq ikonkalar bilan boshlanadi (capacitor.config) — sahifa holatiga qaytariladi
  useEffect(() => { if (!showSplash) splashStatusBar(false); }, [showSplash]);

  useEffect(() => {
    const loadAddresses = useUser.getState().loadAddresses;

    const applyProfile = async (profile) => {
      /*
       * MUHIM TUZATISH (residual risk audit): bu useEffect([])
       * FAQAT bir marta (mount'da) ishga tushadi — shuning uchun
       * yopilgan funksiya (closure) ichida "currentUser"ni
       * TO'G'RIDAN-TO'G'RI ishlatish REACT STALE CLOSURE xatosiga
       * olib kelardi: applyProfile har doim MOUNT PAYTIDAGI
       * currentUser qiymatini ko'rardi, undan keyin (masalan auth
       * hali tugamagan paytda guest manzil qo'shsa) sodir bo'lgan
       * o'zgarishlarni HECH QACHON ko'rmasdi. Natijada guest
       * qo'shgan manzil updateUser() ning O'ZIDA (loadAddresses()
       * gacha yetmasdan ham) yo'qolib qolardi.
       *
       * TUZATISH: useUser.getState().user — bu Zustand'ning
       * to'g'ridan-to'g'ri, ENG SO'NGGI holatni o'qish usuli,
       * React render siklidan MUSTAQIL — closure muammosiga
       * duchor emas.
       */
      const latest = useUser.getState().user;
      updateUser({
        telegramId: profile.telegramId,
        firstName: profile.firstName,
        lastName: profile.lastName,
        username: profile.username,
        languageCode: profile.languageCode,
        isPremium: profile.isPremium,
        photoUrl: profile.photoUrl,
        photoInitials: initialsOf(profile.firstName, profile.lastName),
        // Telegram orqali tasdiqlangan raqam — ishonchli manba (services/phoneVerify.js)
        phone: profile.phoneVerified && profile.phone ? profile.phone : (latest.phone ?? profile.phone ?? null),
        phoneVerified: Boolean(profile.phoneVerified),
        addresses: latest.addresses.length ? latest.addresses : profile.addresses ?? [],
        verified: true,
        // Admin naqd to'lovni o'chirgan bo'lsa — savatda faqat karta (sababi bilan)
        cashDisabled: profile.cashDisabled?.active
          ? { active: true, reason: profile.cashDisabled.reason || '', at: profile.cashDisabled.at || null }
          : null,
      });
      setAuthStatus('done');

      /*
       * ASOSIY TUZATISH (AuthGateModal.jsx bilan BIR XIL, umumiy
       * lib/syncGuestAddresses.js orqali): loadAddresses() DARHOL
       * chaqirilmaydi — avval guest tempId manzillari (agar bo'lsa)
       * SERVERGA ketma-ket saqlanadi, shundan KEYINGINA
       * loadAddresses() chaqiriladi. Bu yerda (App.jsx, fon
       * jarayoni, UI yo'q) xato bo'lsa — faqat log qilinadi,
       * loadAddresses() CHAQIRILMAYDI (manzil local'da tempId
       * bilan qoladi — order baribir muvaffaqiyatli bo'ladi,
       * chunki checkout manzil MA'LUMOTINI to'g'ridan-to'g'ri
       * yuboradi, server Address yozuviga bog'liq emas — faqat
       * "boshqa qurilmada ham ko'rinish" keyinga qoladi).
       */
      const syncResult = await syncGuestAddresses();
      if (!syncResult.ok) {
        console.warn('Guest manzilini serverga saqlab bo\'lmadi (keyinroq qayta urinilishi mumkin):', syncResult.error);
      } else {
        // Serverdagi manzillar va shaxsiy socket xonasi
        await loadAddresses?.();
      }

      const uid = profile._id || profile.id;
      if (uid) joinUserRoom(uid);

      // Telefonni Telegram orqali tasdiqlash — BIR MARTA, ixtiyoriy, buyurtmani to'xtatmaydi
      setTimeout(() => { maybeAskContactOnce(); }, 6000);
    };

    /*
     * authMode==='web': token Login Widget orqali ALLAQACHON
     * olingan (TelegramOnly ekranida) — bu yerda faqat profilni
     * o'qiymiz. authenticateWithTelegram() ISHLATILMAYDI, chunki u
     * Telegram.WebApp.initData'ga tayanadi — brauzerda bu obyekt
     * umuman mavjud emas.
     *
     * MUHIM (Phase 3): guest (hali hech qachon login qilmagan
     * brauzer foydalanuvchisi) uchun ham api.getMe() chaqiriladi —
     * token yo'q bo'lgani uchun bu 401 bilan tugaydi va catch()
     * setAuthStatus('failed') qiladi. Bu XATO EMAS: 'failed'
     * shunchaki "hali autentifikatsiya qilinmagan" degani —
     * ilova guest sifatida ishlayveradi, checkout/booking
     * vaqtida useRequireAuth() kerak bo'lganda AuthGateModal'ni
     * ochadi.
     */
    const authPromise = authMode === 'web'
      ? api.getMe().then((res) => res.user)
      : authenticateWithTelegram();

    authPromise
      .then(applyProfile)
      .catch((err) => {
        console.warn('Auth muvaffaqiyatsiz, mehmon rejimida davom etiladi:', err);
        setAuthStatus('failed');
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      {showSplash && <Splash onDone={finishSplash} />}
      {/*
        v7_startTransition: sahifa almashishi startTransition ichida — lazy sahifa yuklanguncha ESKI sahifa ko'rinib turadi
        (avval Suspense butun ekranni oq spinner bilan almashtirardi: menyu, tuman dvigateli va oynalar o'chib-yonardi).
      */}
      <BrowserRouter future={{ v7_startTransition: true }}>
        <ErrorBoundary>
        <Suspense fallback={<div className="app-shell" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><span className="spinner" /></div>}>
          <PageMounted />
          <StartParamHandler />
          <HomeMemory />
          <ScrollMemory />
          <ResumeMemory />
          {/* Katalog tumani (flag o'chiq bo'lsa umuman chizilmaydi). Splash bilan parallel ishlaydi va uni kuttirmaydi; avto rejimda
              ruxsat so'ralmagan bo'lsa GPS oynasi 24 soatda bir marta (CLAUDE.md 2-qoida istisnosi). */}
          {DISTRICT_SELECTOR_ENABLED && <DistrictEngine />}
          <TelegramBackHandler />
          {/* Reklama oynalari: splash tugagach, bosh sahifada (kuniga bir marta, navbat bilan) */}
          {!showSplash && <PromoModals />}
          {/* Native ilova yangilanishi (iOS/Android); veb va Telegram'da hech narsa qilmaydi */}
          {!showSplash && <AppUpdate />}
          {/* Taom takliflari push'i (iOS/Android): bosilganda taomga o'tish va BIR MARTA rozilik oynasi (bloklamaydi) */}
          {!showSplash && <PromoPush />}
          {/* «Kuryer yo'lga chiqdi» / «Yetkazildi» — ilova ichida banner + ovoz (faol buyurtma bo'lsa; hech narsa so'ramaydi) */}
          {!showSplash && <OrderLiveAlerts />}
          {/* Joylashuv olinmagan bo'lsa — bosh sahifada kichik «ulashasizmi?» oynasi (bloklamaydi) */}
          {!showSplash && DISTRICT_SELECTOR_ENABLED && <LocationPrompt />}
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/restaurant/:id" element={<RestaurantPage />} />
            <Route path="/my-reservations" element={<MyReservationsPage />} />
            <Route path="/favorites" element={<FavoritesPage />} />
            <Route path="/food/:id" element={<FoodPage />} />
            <Route path="/restaurant/:id/reserve" element={<ReservationPage />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/order/track" element={<OrderTrackPage />} />
            {/* Aniq buyurtma (Buyurtmalar ro'yxati, bosh sahifa nishoni) */}
            <Route path="/order/track/:orderId" element={<OrderTrackPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/discover/:type" element={<DiscoverDishesPage />} />
            <Route path="/market" element={<MarketPage />} />
            <Route path="/market/products" element={<MarketProductsPage />} />
            <Route path="/weddings" element={<WeddingsPage />} />
            <Route path="/weddings/venue/:slug" element={<WeddingsPage />} />
            <Route path="/orders" element={<OrdersPage />} />
                          <Route path="/profile" element={<ProfilePage />} />
            <Route path="/help" element={<HelpPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
          </Routes>
        </Suspense>
        </ErrorBoundary>
        {/* Pastki menyu — ilovada BITTA, sahifa almashganda qayta yaratilmaydi (sahifalardagi <BottomNav/> — faqat joy egallovchi) */}
        <NavHost />
        <RepaintKick />
        <FloatingLayer />
        {/* Admin bloklagan mijoz — butun ekranli oyna (sababi bilan) */}
        <BlockedGate />
        {/* To'yxonalar: fonda isitiladigan doimiy iframe (to'yxonalar sahifasi uni ko'rsatadi) */}
        <WeddingHost />
      </BrowserRouter>
    </QueryClientProvider>
  );
}

/**
 * Ulashilgan havola bilan ochilganda (startapp=food_<id>).
 *
 * Parametr getStartParam() da tekshirilgan — faqat to'g'ri
 * ObjectId o'tadi. Taom mavjudligi sahifaning o'zida backend
 * orqali tasdiqlanadi, topilmasa "Taom topilmadi" chiqadi.
 *
 * Ilova ishga tushganda BIR MARTA bajariladi va oddiy
 * navigatsiyaga xalaqit bermaydi.
 */
function StartParamHandler() {
  const navigate = useNavigate();
  const handled = useRef(false);

  useEffect(() => {
    if (handled.current) return;
    handled.current = true;

    const param = getStartParam();
    if (!param) return;
    if (param.type === 'payme_tester') { setPaymeTester(param.on); return; }
    // Bo'lim havolasi: t.me/<bot>/<app>?startapp=weddings | market
    if (param.type === 'section') { navigate(param.to, { replace: true }); return; }
    if (param.type !== 'dish') return;

    // Sahifa o'zi taomni yuklaydi va tekshiradi
    navigate(`/food/${param.id}`, { replace: true });
  }, [navigate]);

  return null;
}

// Android/Telegram "orqaga" tugmasi — useNavigate/useLocation
// kerak bo'lgani uchun BrowserRouter ICHIDA chaqiriladi (App()
// darajasida emas). Tafsilot: hooks/useTelegramBack.js
function TelegramBackHandler() {
  useTelegramBack();
  return null;
}

function initialsOf(first, last) {
  const f = (first || '').trim()[0] || '';
  const l = (last || '').trim()[0] || '';
  return (f + l).toUpperCase() || 'US';
}
