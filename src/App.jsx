import { useEffect, useRef, useState, lazy, Suspense } from 'react';
import { HomeMemory } from '@/lib/lastHome';
import { ScrollToTop } from '@/lib/ScrollToTop';
import { BrowserRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/lib/queryClient';
import { HomePage } from '@/pages/Home/HomePage'; // asosiy sahifa — darhol yuklanadi
// Qolgan sahifalar lazy — kerak bŏlganda yuklanadi (bundle kiçrayadi, tez oçiladi)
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
// Lokma Tŏyxonalari — alohida sayt, Lokma içida (iframe)
const WeddingsPage = lazy(() => import('@/pages/Weddings/WeddingsPage').then((m) => ({ default: m.WeddingsPage })));
import { useUser } from '@/store/user';
import { authenticateWithTelegram, getStartParam, isTelegramEnv } from '@/lib/telegram';
import { api, getAuthToken, hasRefreshToken, restoreSession } from '@/api';
import { joinUserRoom } from '@/lib/socket';
import { syncGuestAddresses } from '@/lib/syncGuestAddresses';
import { I18nProvider } from '@/i18n';
import { useActiveOrderSync } from '@/hooks/useActiveOrderSync';
import { ActiveOrderBadge } from '@/components/ActiveOrderBadge/ActiveOrderBadge';
import { SupportChat } from '@/components/SupportChat/SupportChat';
import { Splash } from '@/components/Splash/Splash';
import { PromoModals } from '@/components/PromoModals/PromoModals';
import { AppUpdate } from '@/components/AppUpdate/AppUpdate';
import { PromoPush } from '@/components/PromoPush/PromoPush';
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


// Global suzuvçi elementlar (buyurtma nişoni + çat) — faqat
// boş sahifada kŏrinadi, içki sahifalarda (restoran, savat,
// bron, qidiruv va h.k.) umuman chiqmaydi.
function FloatingLayer() {
  useActiveOrderSync(); // faol buyurtmani tiklaş + jonli holat (har sahifada, nişon uçun)
  const location = useLocation();
  const isHome = location.pathname === '/';
  // Yordam çati: Lokma Go boş sahifasida VA Lokma Market sahifasida (bŏlim rangi/rasmi SupportChat içida)
  const isMarketPage = location.pathname === '/market';
  return (
    <>
      {isHome && <ActiveOrderBadge />}
      {(isHome || isMarketPage) && <SupportChat />}
    </>
  );
}

// iOS: sahifa almaşgaç (orqaga ham) slayderlar oq qolmasin — lib/repaintKick.js
function RepaintKick() {
  const { pathname } = useLocation();
  useEffect(() => { if (isIOSDevice()) installRepaintKick(); }, []);
  useEffect(() => { if (isIOSDevice()) scheduleRepaintKick(); }, [pathname]);
  return null;
}

export default function App() {
  /*
   * PHASE 3 (Guest-First Auth): ilova endi HAR DOIM <AppInner />
   * kŏrsatadi — Telegram içida ham, Safari'da ham, guest bŏlsa
   * ham. TelegramOnly (Login Widget) endi App darajasida BLOKLOVÇI
   * ekran sifatida işlatilmaydi — u faqat AuthGateModal içida
   * (order/booking submit vaqtida, useRequireAuth() orqali) chiqadi.
   * TelegramOnly.jsx fayli ŏzi ŏzgartirilmadi, faqat bu yerdan
   * çaqirilişi olib tashlandi.
   *
   * AVVAL (2-bosqich): brauzerda login qilinmagan bŏlsa <TelegramOnly />
   * tŏliq ekranni bloklardi — Main Page'ni umuman kŏrsatmasdi.
   */
  const inTelegram = isTelegramEnv();

  /*
   * ═══ SESSIYANI TIKLAŞ (ŏzgarishsiz — mavjud mexanizm) ═══
   *
   * accessToken sessionStorage'da saqlanadi — brauzer/tab
   * yopilganda ŏchadi. Agar refreshToken localStorage'da bŏlsa
   * (oldin login qiliñan bŏlsa), jimgina tiklaymiz. Bu YAÑI
   * (hech qaçon login qilmagan) guest uçun UMUMAN işga
   * tuşmaydi (hasRefreshToken()===false), şuniñ uçun ular
   * uçun Main Page HEÇ QANDAY keçikişsiz ochiladi.
   */
  const [restoring, setRestoring] = useState(
    () => !inTelegram && !getAuthToken() && hasRefreshToken(),
  );

  useEffect(() => {
    if (!restoring) return;
    let cancelled = false;
    restoreSession()
      .catch(() => { /* tiklab bŏlmadi — AppInner guest sifatida oçiladi */ })
      .finally(() => { if (!cancelled) setRestoring(false); });
    return () => { cancelled = true; };
  }, [restoring]);

  return (
    <I18nProvider>
      {restoring ? null : <AppInner authMode={inTelegram ? 'telegram' : 'web'} />}
    </I18nProvider>
  );
}

/*
 * Menyu tablari sahifalariniñ kodi ilova oçilgaç FONDA oldindan yuklanadi (bŏsh vaqtda, ~3 s keyin):
 * tab bosilganda sahifa Telegram'dagidek DARHOL almaşadi — tarmoqdan kod kutilmaydi (lazy bŏlib qoladi,
 * birinçi oçiliş tezligiga ta'sir qilmaydi).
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
  const updateUser = useUser((s) => s.updateUser);
  const setAuthStatus = useUser((s) => s.setAuthStatus);

  // Splash faqat sessiya boşида bir marta (qayta yuklaшда emas)
  const [showSplash, setShowSplash] = useState(() => !sessionStorage.getItem('lokmago_splash_seen'));

  const finishSplash = () => {
    sessionStorage.setItem('lokmago_splash_seen', '1');
    setShowSplash(false);
  };

  // Joriy bŏlim (Lokma Go / Market) rañlari — sahifa yañilansa ham tiklanadi
  useEffect(() => { initSectionTheme(); }, [showSplash]);

  useEffect(() => {
    const loadAddresses = useUser.getState().loadAddresses;

    const applyProfile = async (profile) => {
      /*
       * MUHIM TUZATIŞ (residual risk audit): bu useEffect([])
       * FAQAT bir marta (mount'da) işga tuşadi — şuniñ uçun
       * yopilgan funksiya (closure) içida "currentUser"ni
       * TŎĞRIDAN-TŎĞRI işlatiş REACT STALE CLOSURE xatosiga
       * olib kelardi: applyProfile har doim MOUNT PAYTIDAGI
       * currentUser qiymatini kŏrardi, undan keyin (masalan auth
       * hali tugamagan paytda guest manzil qŏşsa) sodir bŏlgan
       * ŏzgarişlarni HEÇ QAÇON kŏrmasdi. Natijada guest
       * qŏşgan manzil updateUser() niñ ŎZIDA (loadAddresses()
       * gaça yetmasdan ham) yŏqolib qolardi.
       *
       * TUZATIŞ: useUser.getState().user — bu Zustand'niñ
       * tŏğridan-tŏğri, EÑ SŎÑGI holatni ŏqiş usuli,
       * React render siklidan MUSTAQIL — closure muammosiga
       * duçor emas.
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
        // Admin naqd tŏlovni ŏçirgan bŏlsa — savatda faqat karta (sababi bilan)
        cashDisabled: profile.cashDisabled?.active
          ? { active: true, reason: profile.cashDisabled.reason || '', at: profile.cashDisabled.at || null }
          : null,
      });
      setAuthStatus('done');

      /*
       * ASOSIY TUZATIŞ (AuthGateModal.jsx bilan BIR XIL, umumiy
       * lib/syncGuestAddresses.js orqali): loadAddresses() DARHOL
       * çaqirilmaydi — avval guest tempId manzillari (agar bŏlsa)
       * SERVERGA ketma-ket saqlanadi, şundan KEYIÑINA
       * loadAddresses() chaqiriladi. Bu yerda (App.jsx, fon
       * jarayoni, UI yŏq) xato bŏlsa — faqat log qilinadi,
       * loadAddresses() ÇAQIRILMAYDI (manzil local'da tempId
       * bilan qoladi — order baribir muvaffaqiyatli bŏladi,
       * çunki checkout manzil MA'LUMOTINI tŏğridan-tŏğri
       * yuboradi, server Address yozuviga boğliq emas — faqat
       * "boşqa qurilmada ham kŏriniş" keyiña qoladi).
       */
      const syncResult = await syncGuestAddresses();
      if (!syncResult.ok) {
        console.warn('Guest manzilini serverga saqlab bŏlmadi (keyinroq qayta urinilişi mumkin):', syncResult.error);
      } else {
        // Serverdagi manzillar va şaxsiy socket xonasi
        await loadAddresses?.();
      }

      const uid = profile._id || profile.id;
      if (uid) joinUserRoom(uid);

      // Telefonni Telegram orqali tasdiqlaş — BIR MARTA, ixtiyoriy, buyurtmani tŏxtatmaydi
      setTimeout(() => { maybeAskContactOnce(); }, 6000);
    };

    /*
     * authMode==='web': token Login Widget orqali ALLAQAÇON
     * oliñan (TelegramOnly ekranida) — bu yerda faqat profilni
     * ŏqiymiz. authenticateWithTelegram() IŞLATILMAYDI, çunki u
     * Telegram.WebApp.initData'ga tayanadi — brauzerda bu obyekt
     * umuman mavjud emas.
     *
     * MUHIM (Phase 3): guest (hali heç qaçon login qilmagan
     * brauzer foydalanuvçisi) uçun ham api.getMe() çaqiriladi —
     * token yŏq bŏlgani uçun bu 401 bilan tugaydi va catch()
     * setAuthStatus('failed') qiladi. Bu XATO EMAS: 'failed'
     * şunçaki "hali autentifikatsiya qilinmagan" degani —
     * ilova guest sifatida işlayveradi, checkout/booking
     * vaqtida useRequireAuth() kerak bŏlganda AuthGateModal'ni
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
        v7_startTransition: sahifa almaşişi startTransition içida — lazy sahifa yuklañunça ESKI sahifa kŏrinib turadi
        (avval Suspense butun ekranni oq spinner bilan almaştirardi: menyu, tuman dvigateli va oynalar ŏchib-yonardi).
      */}
      <BrowserRouter future={{ v7_startTransition: true }}>
        <ErrorBoundary>
        <Suspense fallback={<div className="app-shell" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><span className="spinner" /></div>}>
          <StartParamHandler />
          <HomeMemory />
          <ScrollToTop />
          {/* Katalog tumani (flag ŏçiq bŏlsa umuman çizilmaydi). Splash bilan parallel işlaydi va uni kuttirmaydi; avto rejimda
              ruxsat sŏralmagan bŏlsa GPS oynasi 24 soatda bir marta (CLAUDE.md 2-qoida istisnosi). */}
          {DISTRICT_SELECTOR_ENABLED && <DistrictEngine />}
          <TelegramBackHandler />
          {/* Reklama oynalari: splash tugagaç, boş sahifada (kuniga bir marta, navbat bilan) */}
          {!showSplash && <PromoModals />}
          {/* Native ilova yañilanişi (iOS/Android); veb va Telegram'da heç narsa qilmaydi */}
          {!showSplash && <AppUpdate />}
          {/* Taom takliflari push'i (iOS/Android): bosilganda taomga ŏtiş va BIR MARTA rozilik oynasi (bloklamaydi) */}
          {!showSplash && <PromoPush />}
          {/* Joylaşuv olinmagan bŏlsa — boş sahifada kiçik «ulaşasizmi?» oynasi (bloklamaydi) */}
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
            {/* Aniq buyurtma (Buyurtmalar rŏyxati, boş sahifa nişoni) */}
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
        {/* Pastki menyu — ilovada BITTA, sahifa almaşganda qayta yaratilmaydi (sahifalardagi <BottomNav/> — faqat joy egallovçi) */}
        <NavHost />
        <RepaintKick />
        <FloatingLayer />
        {/* Admin bloklagan mijoz — butun ekranli oyna (sababi bilan) */}
        <BlockedGate />
        {/* Tŏyxonalar: fonda isitiladigan doimiy iframe (tŏyxonalar sahifasi uni kŏrsatadi) */}
        <WeddingHost />
      </BrowserRouter>
    </QueryClientProvider>
  );
}

/**
 * Ulaşilgan havola bilan oçilganda (startapp=food_<id>).
 *
 * Parametr getStartParam() da tekşirilgan — faqat tŏğri
 * ObjectId ŏtadi. Taom mavjudligi sahifaniñ ŏzida backend
 * orqali tasdiqlanadi, topilmasa "Taom topilmadi" chiqadi.
 *
 * Ilova işga tuşganda BIR MARTA bajariladi va oddiy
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
    // Bŏlim havolasi: t.me/<bot>/<app>?startapp=weddiñs | market
    if (param.type === 'section') { navigate(param.to, { replace: true }); return; }
    if (param.type !== 'dish') return;

    // Sahifa ŏzi taomni yuklaydi va tekşiradi
    navigate(`/food/${param.id}`, { replace: true });
  }, [navigate]);

  return null;
}

// Android/Telegram "orqaga" tugmasi — useNavigate/useLocation
// kerak bŏlgani uçun BrowserRouter IÇIDA çaqiriladi (App()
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
