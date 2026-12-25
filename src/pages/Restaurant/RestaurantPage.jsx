import { deliveryTerms, hasDeliveryTerms } from '@/lib/deliveryInfo';
import { formatSom } from '@/lib/utils';
import { useMemo, useState, useEffect, useRef, useCallback } from 'react';
import { CATEGORIES } from '@/data/categories';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { Icon } from '@/components/Icon';
import { DishScrollCard } from '@/components/DishScrollCard';
import { DishModal } from '@/components/DishModal';
import { CartBar } from '@/components/CartBar';
import { BottomNav } from '@/components/BottomNav';
import { useBack } from '@/hooks/useBack';
import { useSyncSection } from '@/hooks/useSyncSection';
import { isStoreRestaurant } from '@/lib/storeKind';
import { RestaurantHero, RestaurantIdentity, RestaurantStats, MinOrderBar, ReserveBanner } from '@/components/RestaurantPage/RestaurantHeader';
import { StoreCatsTitle, StoreCheckout, StoreHeader, StoreTopBar } from '@/components/StorePage/StorePage';
import { SectionChips } from '@/components/RestaurantPage/SectionChips';
import { brandVars } from '@/lib/restaurantUi';
import { RestaurantInfoSheet } from '@/components/RestaurantInfoSheet';
import { useI18n } from '@/i18n';
import { marketCatLabel } from '@/data/market';
import { DiscountSlider } from '@/components/MarketSlider/DiscountSlider';
import { isDiscountedDish, discountPercent } from '@/lib/discount';
import { useUser } from '@/store/user';
import { haptic, shareRestaurant } from '@/lib/telegram';
import { useClosedAlert, useOpenStatus } from '@/hooks/useOpenStatus';
import { ClosedAlert } from '@/components/ClosedAlert';
import { useRestaurant, useDishes, useMarketCategories, useStoreMenuIndex, useStoreMenuSection } from '@/hooks/queries';
import { StoreCategoryGrid, StoreCategoryHead } from '@/components/StoreCategories/StoreCategories';
import { buildStoreCategoryCards } from '@/lib/storeCategories';
import { useUI } from '@/store/ui';
import { StoreMenuSection } from '@/components/RestaurantPage/StoreMenuSection';
import { api } from '@/api';
import './Restaurant.css';
import { openLink as openExternalLink } from '@/lib/openLink';

const REVIEWS_TAB = '__reviews__';
const SALE_TAB = '__sale__';
// Do'kon bo'limlari hali kelmagan — nomsiz skeleton (avval "Boshqa mahsulotlar" deb chiqib, chalg'itardi)
const LOADING_SECTION = '__loading__';
// Do'kon: mahsulotlar kategoriya kartochkalari (bitta bo'lim; ichida kartochkalar yoki tanlangan kategoriya mahsulotlari)
const CATS_TAB = '__cats__';
// Do'kon qoidasi — server services/storeRules.js bilan bir xil (eski serverda isStore bo'lmasa ham)

export function RestaurantPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { t, lang } = useI18n();
  const [modalDish, setModalDish] = useState(null);
  // Sevimlilar — localStorage'da saqlanadi.
  // Selector primitiv (boolean) qaytarishi shart: massiv qaytarilsa
  // har render'da yangi havola bo'lib, cheksiz qayta render bo'ladi.
  const toggleFavorite = useUser((st) => st.toggleFavorite);
  const isFav = useUser((st) =>
    Boolean(st.user.favorites?.restaurants?.includes(id)));
  const [infoOpen, setInfoOpen] = useState(false);
  const { closedInfo, showClosed, hideClosed } = useClosedAlert();

  const highlightHandled = useRef(false);

  /*
   * Kartadan kelinganda (RestaurantCard/MarketStoreCard) — ro'yxatdagi restoran ma'lumoti.
   * Sahifa server javobini kutmasdan shu bilan chiziladi va menyu so'rovi darhol boshlanadi.
   * Birinchi render'da bir marta olinadi: keyin location.state tozalansa ham (highlightDish) yo'qolmaydi.
   */
  const [previewRestaurant] = useState(() => location.state?.preview || null);

  // Real data — TanStack Query
  const { data: restaurant, isLoading: restLoading, error: restError, isPlaceholderData: restIsPreview } = useRestaurant(id, previewRestaurant);
  // Sharhlar faqat to'liq javobda bor (kartadagi preview'da yo'q)
  const restaurantReviews = restaurant?.reviews || [];

  /*
   * DO'KON (Lokma Market): menyu Lokma Go taom kategoriyalari (Milliy taom, Osh...) bilan
   * EMAS, Market kategoriyalari (Mevalar, Sut, Go'sht...) bo'yicha guruhlanadi, tepada
   * "Chegirmalar". Kategoriyalar ro'yxati serverdan (GET /market/categories).
   */
  const isStore = isStoreRestaurant(restaurant);
  /*
   * RESTORAN: butun menyu bir so'rovda (odatda ~100 ta). DO'KON: 2000+ mahsulot bo'lishi mumkin — shuning uchun
   * faqat bo'limlar ro'yxati (yengil) olinadi, mahsulotlar har bo'lim ekranga yaqinlashganda sahifa-sahifa
   * (components/RestaurantPage/StoreMenuSection.jsx). Do'konda butun ro'yxat HECH QACHON bir yo'la so'ralmaydi.
   */
  const { data: rawDishes = [], isLoading: dishesLoading } = useDishes(restaurant && !isStore ? id : '');
  const { data: menuIndex, isError: indexError, refetch: refetchIndex } = useStoreMenuIndex(id, isStore);
  const indexLoading = isStore && !menuIndex && !indexError;
  // Havola orqali kirilganda ham bo'lim mazmunga mos bo'ladi (do'kon → Market, restoran → Go): ranglar, pastki menyu, "Назад"
  useSyncSection(restaurant ? isStore : undefined);
  const goBack = useBack();
  const { data: market } = useMarketCategories(isStore);
  const catsLoading = isStore && !market;
  const marketCatMap = useMemo(() => new Map((market?.categories || []).map((c) => [c.value, c])), [market]);

  // Ish vaqti har daqiqada qayta hisoblanadi: restoran ochilganda
  // sahifa o'zi jonlanadi, mijoz yangilashi shart emas
  const { isOpen, hoursLabel, offToday, daysLabel, alertInfo, manualClosed, closedReason } = useOpenStatus(restaurant);

  /*
   * ═══ RESTORANGACHA YO'NALISH ═══
   *
   * Koordinatalar bo'lmasa tugma UMUMAN ko'rsatilmaydi. Sabab:
   * koordinatasiz Yandex faqat qidiruv oynasini ochardi va
   * mijozda "bosdim, hech narsa bo'lmadi" degan taassurot
   * qolardi. Ishlamaydigan tugmadan ko'ra yo'q tugma yaxshi.
   */
  const hasCoords = Number.isFinite(restaurant?.lat) && Number.isFinite(restaurant?.lng);

  const openRoute = () => {
    if (!hasCoords) return;
    haptic();

    const dest = `${restaurant.lat},${restaurant.lng}`;

    /*
     * `rtext=~` — boshlanish nuqtasi BO'SH qoldiriladi.
     *
     * Mijozning joylashuvini o'zimiz so'rab, uzatishimiz ham
     * mumkin edi, lekin bu yomonroq: brauzer ruxsat so'raydi,
     * mijoz kutadi, rad etsa esa umuman ishlamaydi. Bo'sh
     * qoldirilsa Yandex O'ZI joriy joylashuvni oladi — u
     * allaqachon ruxsatga ega va aniqroq ishlaydi.
     *
     * `rtt=auto` — avtomobil yo'nalishi (kuryer emas, mijoz
     * o'zi borishi uchun).
     */
    const url = `https://yandex.uz/maps/?rtext=~${dest}&rtt=auto&z=16`;

    openExternalLink(url);
  };

  // Taomlarga restoran meta'sini biriktiramiz (savatга to'g'ri o'tishi uchun)
  const attachMeta = useCallback((d) => ({
    ...d,
    // Savat aynan shu maydon bo'yicha guruhlaydi — bo'lmasa buyurtma yaratilmaydi
    restaurantId: d.restaurantId || restaurant?.id || restaurant?._id || id,
    restaurantName: restaurant?.name,
    restaurantTint: restaurant?.tint,
    restaurantIcon: restaurant?.icon,
    restaurantDeliveryMin: restaurant?.deliveryMin,
    restaurantDeliveryMax: restaurant?.deliveryMax,
    restaurantDeliveryFee: restaurant?.deliveryFee,
    // Naqd qabul qilinadimi — savatda to'lov tanlovi uchun
    restaurantCashEnabled: restaurant?.cashEnabled,
  }), [restaurant, id]);
  const restaurantDishes = useMemo(() => rawDishes.map(attachMeta), [rawDishes, attachMeta]);

  const sections = useMemo(() => {
    if (isStore) {
      // Bo'limlar ro'yxati/kategoriyalar hali kelmagan — vaqtincha bitta skeletonli guruh
      if (!market || !menuIndex) return [[LOADING_SECTION, { key: '__loading__', count: 0, loading: true }], [REVIEWS_TAB, []]];
      const out = [];
      // Mahsulotlar — kategoriya kartochkalari (lib/storeCategories.js); mahsulot yo'q do'konda bo'lim chiqmaydi
      if (menuIndex.total > 0) out.push([CATS_TAB, { key: CATS_TAB, count: menuIndex.total }]);
      // Chegirmalar kategoriyalardan KEYIN: namunada sahifa kategoriyalar bilan boshlanadi
      if (menuIndex.sale > 0) out.push([SALE_TAB, { key: '__sale__', count: menuIndex.sale }]);
      out.push([REVIEWS_TAB, []]);
      return out;
    }
    /*
     * Taomlar platformaning YAGONA kategoriyalari bo'yicha
     * guruhlanadi (Milliy taom, Osh, Shashlik...), restoran
     * o'zi yozgan erkin "section" matni bo'yicha emas.
     *
     * Sabab: har restoran o'z bilganicha yozadi ("bambuk",
     * "ddb", "zakuska") va mijoz uchun bu hech narsa
     * anglatmaydi. Kategoriya esa taom qo'shilganda ro'yxatdan
     * tanlanadi, ya'ni doim tushunarli va bir xil.
     *
     * Tartib ham CATEGORIES ro'yxatidagidek — barcha restoranda
     * bir xil ketma-ketlik.
     */
    const byId = new Map();
    restaurantDishes.forEach((d) => {
      const key = d.category || '__other__';
      if (!byId.has(key)) byId.set(key, []);
      byId.get(key).push(d);
    });

    const map = new Map();

    // Avval ma'lum kategoriyalar — belgilangan tartibda
    CATEGORIES.forEach(({ id, label }) => {
      const items = byId.get(id);
      if (items?.length) {
        map.set(label, items);
        byId.delete(id);
      }
    });

    // Qolganlari (kategoriyasi yo'q yoki ro'yxatda yo'q) — oxirida
    const rest = [];
    byId.forEach((items) => rest.push(...items));
    if (rest.length) map.set('Boshqa', rest);
    // Bo'sh kategoriya ko'rsatilmaydi — taomi yo'q bo'lim
    // tabda ham, ro'yxatda ham chiqmasligi kerak
    const list = Array.from(map.entries()).filter(([, items]) => items.length > 0);
    /*
     * "Super Chegirmalar" — birinchi bo'lim: BARCHA kategoriyalardagi chegirmali taomlar (oldPrice > price,
     * lib/discount.js) bir joyga yig'iladi, katta chegirma birinchi. Chegirmali taom bo'lmasa — bo'lim UMUMAN
     * chiqmaydi. Taom o'z kategoriyasida ham qoladi. Yig'ish mijozda: server o'zgarmaydi (restart shart emas).
     */
    const sale = restaurantDishes
      .filter(isDiscountedDish)
      .sort((a, b) => discountPercent(b) - discountPercent(a));
    if (sale.length > 0) list.unshift([SALE_TAB, sale]);
    list.push([REVIEWS_TAB, []]);
    return list;
  }, [restaurantDishes, isStore, market, menuIndex, lang, t]);

  // Ulashilган havola bilan kelinса (highlightDish) — o'sha taomni avtomatik ochamiz
  useEffect(() => {
    const targetId = location.state?.highlightDish;
    if (!targetId || highlightHandled.current) return;
    // Do'kon: mahsulotlar sahifa-sahifa — ulashilgan mahsulot to'g'ridan-to'g'ri olinadi (butun ro'yxat kerak emas)
    if (isStore) {
      if (!restaurant) return;
      highlightHandled.current = true;
      navigate(location.pathname, { replace: true, state: {} });
      api.getDish(targetId).then((d) => { if (d) setModalDish(attachMeta(d)); }).catch(() => {});
      return;
    }
    if (restaurantDishes.length === 0) return;
    const dish = restaurantDishes.find((d) => (d.id || d._id) === targetId);
    if (dish) {
      highlightHandled.current = true;
      // Kичик kechikish bilan ochamiz (sahifa render bo'lib ulgursin)
      setTimeout(() => setModalDish(dish), 300);
      // State'ни tozalaymiz (qayta ochilmasligi uchun)
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [restaurantDishes, location.state, location.pathname, navigate, isStore, restaurant, attachMeta]);

  const [active, setActive] = useState('');
  // "Barchasini ko'rish": bo'lim karuseldan 2 ustunli setkaga yoyiladi (tanlanmagan bo'lsa — standart qoida pastda)
  const [expanded, setExpanded] = useState({});

  // Do'kon: kategoriya kartochkalari → tanlangan kategoriya mahsulotlari
  const [openCat, setOpenCat] = useState(null);
  const catScrollY = useRef(0);
  const catCards = useMemo(() => (isStore && market && menuIndex
    ? buildStoreCategoryCards({ menuIndex, market, lang, otherLabel: t('otherProducts') }) : []), [isStore, market, menuIndex, lang, t]);
  const allCard = useMemo(() => ({ id: '__all__', all: true, section: '', label: t('storeAllProducts'), emoji: '🛒', image: '', count: menuIndex?.total || 0 }), [menuIndex, t]);
  const gridCards = useMemo(() => [allCard, ...catCards], [allCard, catCards]);
  const catCount = useCallback((n) => t('storeCatCount', { n: Number(n).toLocaleString('ru-RU') }), [t]);
  const closeCat = useCallback(() => {
    setOpenCat(null);
    // Kartochkalar ro'yxatidagi joyga silliq qaytadi
    requestAnimationFrame(() => window.scrollTo({ top: catScrollY.current, behavior: 'smooth' }));
  }, []);
  const pickCat = useCallback((card) => {
    haptic();
    catScrollY.current = window.scrollY;
    setOpenCat(card);
    requestAnimationFrame(() => document.getElementById(`sec-${CATS_TAB}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }, []);
  // Tizim/Telegram "orqaga" — avval kategoriyadan chiqadi (sahifadan emas); boshqa do'konga o'tilsa yopiladi
  const closeCatRef = useRef(closeCat);
  closeCatRef.current = closeCat;
  useEffect(() => {
    if (!openCat) return undefined;
    return useUI.getState().pushModal(closeCatRef);
  }, [openCat]);
  useEffect(() => { setOpenCat(null); }, [id]);
  const tabsRef = useRef(null);
  // Bosilgandan keyin kuzatuvchi darhol boshqa bo'limga
  // o'tkazib yubormasligi uchun qisqa muddat to'xtatiladi
  const lockRef = useRef(0);

  /*
   * MENYU KO'RINISHI — hamma restoranda BIR XIL: har bo'lim gorizontal karusel + "Barchasini ko'rish".
   * Bo'limlar 1–2 ta bo'lsa karusel boshidan YOYILGAN (2 ustunli setka) — sahifada bo'sh joy bor, surish shart emas.
   * Mijoz istalgan bo'limni "Barchasini ko'rish" / "Yig'ish" bilan almashtira oladi.
   */
  const dishSectionNames = sections.filter(([name]) => name !== REVIEWS_TAB && name !== SALE_TAB && name !== CATS_TAB).map(([name]) => name);
  const dishSections = dishSectionNames.length;
  const defaultExpanded = dishSections > 0 && dishSections <= 2;
  const toggleSection = (name) => { haptic(); setExpanded((m) => ({ ...m, [name]: !(m[name] ?? defaultExpanded) })); };

  function scrollTo(name) {
    setActive(name);
    lockRef.current = Date.now() + 700;
    document.getElementById(`sec-${name}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /**
   * Aylantirilganda joriy bo'lim o'zi belgilanadi (Yandex Eda kabi).
   * Avval faol tab faqat bosilganda o'zgarardi — pastga surilganda
   * yuqorida noto'g'ri bo'lim yonib turardi.
   */
  useEffect(() => {
    if (sections.length === 0) return;

    const nodes = sections
      .map(([name]) => document.getElementById(`sec-${name}`))
      .filter(Boolean);
    if (nodes.length === 0) return;

    const io = new IntersectionObserver(
      (entries) => {
        if (Date.now() < lockRef.current) return;
        // Ekranning yuqori qismidagi eng birinchi bo'lim
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) setActive(visible.target.id.replace('sec-', ''));
      },
      // Tepadagi yopishqoq panel ostidagi tor "o'qish chizig'i"
      { rootMargin: '-96px 0px -70% 0px', threshold: 0 },
    );

    nodes.forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, [sections]);

  /*
   * Do'kon bo'limlari kelgan zahoti faol bo'lim tozalanadi va chiplar boshiga qaytadi:
   * yuklanish paytida sahifa qisqa bo'lib, "Sharhlar" faol bo'lib qolardi va bo'limlar
   * kelganda chiplar qatori oxiriga surilgan holda turardi.
   */
  const wasLoading = useRef(false);
  const firstSection = sections[0]?.[0];
  useEffect(() => {
    if (firstSection === LOADING_SECTION) { wasLoading.current = true; return; }
    if (!wasLoading.current) return;
    wasLoading.current = false;
    setActive('');
    if (tabsRef.current) tabsRef.current.scrollLeft = 0;
  }, [firstSection]);

  /** Faol chip gorizontal ro'yxatda ko'rinib tursin. */
  useEffect(() => {
    if (!active || !tabsRef.current) return;
    const chip = tabsRef.current.querySelector('[data-on="1"]');
    if (chip) chip.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }, [active]);

  if (restLoading) {
    return <div className="app-shell rest-loading"><div className="spinner" /></div>;
  }

  // Xato yoki topilmadi — tushunarli xabar va chiqish yo'li
  if (restError || !restaurant) {
    return (
      <div className="app-shell rest-error">
        <Icon name="info" size={48} color="var(--muted-2)" />
        <div className="rest-error__title">{t('restaurantClosedTitle')}</div>
        <p className="rest-error__text">
          {restError?.message?.includes('404') || restError?.status === 404
            ? t('restaurantNotFoundMsg')
            : t('restaurantLoadFailedMsg')}
        </p>
        <div className="rest-error__actions">
          <button onClick={() => window.location.reload()} className="rest-error__btn rest-error__btn--primary">
            Qayta urinish
          </button>
          <button onClick={() => navigate('/')} className="rest-error__btn">
            Bosh sahifa
          </button>
        </div>
      </div>
    );
  }

  // Stol bron qilish: restoranda yoqilgan bo'lsa va bu do'kon bo'lmasa
  const canReserve = restaurant.reservationEnabled !== false && !isStore;
  // Statistika kartasi: HAR DOIM 4 ta teng ustun (ma'lumot bo'lmasa ustun xiralashadi). Bepul yetkazish — birinchi ustun yorlig'ida
  // "Shartlar va ish vaqti" oynasi (RestaurantInfoSheet) — mijozga ko'rsatiladigan hech narsa bo'lmasa karta o'chiq
  const hasInfo = Boolean(
    restaurant.openTime || restaurant.closeTime || restaurant.legalName || restaurant.legalAddress || restaurant.inn || restaurant.address ||
    restaurant.minOrderAmount > 0 || restaurant.serviceFeePercent > 0 || hasDeliveryTerms(restaurant),
  );
  const minOrder = Number(restaurant.minOrderAmount) || 0;
  const near = restaurant.nearMinOrder;
  const hasNear = Boolean(near && near.minOrderAmount < minOrder);
  const terms = deliveryTerms(restaurant);
  const hasRating = restaurant.rating > 0;
  const reviewN = Number(restaurant.reviewCount) || 0;
  // Yo'nalish bahosi — faqat server haqiqiy son bersa (routeRating); yo'q bo'lsa taxminiy son CHIZILMAYDI
  const routeScore = Number(restaurant.routeRating);
  const hasRouteScore = hasCoords && Number.isFinite(routeScore) && routeScore > 0;
  const feeValue = terms.mode === 'off' ? '—'
    : terms.mode === 'flat' ? (terms.free ? t('free') : formatSom(terms.fee))
      : t('restFromAmount', { sum: formatSom(terms.basePrice || terms.perKm) });
  const freeValue = terms.mode === 'off' ? '—'
    : terms.mode === 'flat' && terms.free ? t('restFreeAll')
      : terms.threshold > 0 ? t('restFromAmount', { sum: formatSom(terms.threshold) }) : '—';
  const statItems = [
    { key: 'fee', tone: 'green', icon: 'bike', disabled: terms.mode === 'off', value: feeValue, label: t('restDeliveryFee') },
    // «Bepul yetkazish» qiymati bo'sh bo'lsa (—) kartochka umuman ko'rsatilmaydi; qolganlar teng kenglikda
    ...(freeValue === '—' ? [] : [{ key: 'free', tone: 'green', icon: 'gift', value: freeValue, label: t('restFreeFrom'), accentLabel: true }]),
    {
      key: 'rating', tone: 'gold', icon: 'star', disabled: !hasRating,
      value: hasRating ? Number(restaurant.rating).toFixed(1) : t('restNoRating'),
      label: reviewN > 0 ? t('restReviewsN', { n: reviewN.toLocaleString('ru-RU') }) : t('restRating'),
      onClick: () => scrollTo(REVIEWS_TAB),
    },
    { key: 'route', tone: 'blue', icon: 'nav', disabled: !hasCoords, value: t('routeLabel'), label: hasRouteScore ? routeScore.toFixed(1) : (hasCoords ? t('routeSubLabel') : t('restNoRoute')), strongLabel: hasRouteScore, onClick: openRoute },
    { key: 'info', tone: 'blue', icon: 'info', disabled: !hasInfo, value: t('termsLabel'), label: t('workingHoursLabel'), onClick: () => { haptic(); setInfoOpen(true); } },
  ];

  const closedNote = !isOpen && (
    <div className="rest-closed">
      <Icon name="clock" size={16} color="var(--danger)" />
      <span>
        {manualClosed ? 'Hozir yopiq' : offToday ? 'Bugun ishlamaydi (dam olish kuni)' : 'Hozir yopiq'}
        {manualClosed && closedReason && <> · {closedReason}</>}
        {hoursLabel && <> · Ish vaqti {hoursLabel}</>}
        {daysLabel && <> · Ish kunlari {daysLabel}</>}
      </span>
    </div>
  );

  return (
    <div className={`app-shell restaurant restaurant-page${isStore ? ' restaurant-page--store' : ''}`} style={brandVars(restaurant.brandColor)}>
      {isStore ? (
        <StoreTopBar
          isFav={isFav}
          onBack={openCat ? closeCat : goBack}
          onFav={() => { haptic(); toggleFavorite('restaurant', id); }}
          backLabel={t('back')}
          onShare={() => shareRestaurant({ ...restaurant, id })}
          favLabel={t(isFav ? 'restFavRemove' : 'restFavAdd')}
          shareLabel={t('share')}
        />
      ) : (
        <RestaurantHero
          restaurant={restaurant}
          isFav={isFav}
          onBack={openCat ? closeCat : goBack}
          onFav={() => { haptic(); toggleFavorite('restaurant', id); }}
          backLabel={t('back')}
          onShare={() => shareRestaurant({ ...restaurant, id })}
          favLabel={t(isFav ? 'restFavRemove' : 'restFavAdd')}
          shareLabel={t('share')}
        />
      )}

      {/* Oq varaq: belgi · NOM · holat · statistika · bron (do'kon — StoreHeader); har biri o'z ma'lumoti bilan */}
      {isStore ? (
        <>
          <StoreHeader restaurant={restaurant} isOpen={isOpen} offToday={offToday} hoursLabel={hoursLabel} onInfo={() => { haptic(); setInfoOpen(true); }} onReviews={() => scrollTo(REVIEWS_TAB)} />
          {/* "Hozir yopiq" holat belgisida bor — bu yerda faqat qo'shimcha ma'lumot (sabab, ish kunlari) bo'lsa */}
          {closedNote && ((manualClosed && closedReason) || daysLabel) && <div className="sp-notice">{closedNote}</div>}
        </>
      ) : (
        <div className="rp-sheet">
          <RestaurantIdentity
            restaurant={restaurant}
            isOpen={isOpen}
            offToday={offToday}
            hoursLabel={hoursLabel}
            onHours={() => { haptic(); setInfoOpen(true); }}
            t={t}
          />

          {/* Yopiq bo'lsa sababni aytamiz (ish vaqti/kunlari) */}
          {closedNote}

          <RestaurantStats items={statItems} />
          <MinOrderBar
            label={t('minOrderLabel')}
            value={minOrder > 0 ? formatSom(minOrder) : t('unlimited')}
            none={minOrder <= 0}
            nearLabel={hasNear ? t('nearMinLabel').replace('{km}', Number(near.radiusKm).toLocaleString('ru-RU')) : null}
            nearValue={hasNear ? formatSom(near.minOrderAmount) : null}
          />

          {/* Stol bron qilish — do'konda stol yo'q (server isStore beradi; eski serverda kind/category bo'yicha ham yashiriladi) */}
          {canReserve && <ReserveBanner label={t('reserveTable')} onClick={() => {
            // Lokma admini yopgan restoranda bron qabul qilinmaydi
            if (manualClosed) { haptic(); showClosed({ name: restaurant?.name, ...alertInfo }); return; }
            navigate(`/restaurant/${id}/reserve`);
          }} />}
        </div>
      )}

      {/* Bo'limlar — ikonkali chiplar (do'konda yo'q: kategoriyalar to'g'ridan-to'g'ri pastda) */}
      {!isStore && (
      <SectionChips
        sections={sections.filter(([name]) => name !== LOADING_SECTION)}
        active={active}
        onPick={scrollTo}
        innerRef={tabsRef}
        kindOf={(name) => (name === REVIEWS_TAB ? 'reviews' : name === SALE_TAB ? 'sale' : 'dish')}
        labelOf={(name) => (name === CATS_TAB ? t('storeCategoriesTitle') : name === REVIEWS_TAB ? (restIsPreview ? t('reviewsLabel') : `${t('reviewsLabel')} (${restaurantReviews.length})`) : name === SALE_TAB ? (isStore ? t('saleTab') : t('discountedDishes')) : name)}
      />
      )}

      {/* Menyu + sharhlar */}
      <div className="rest-content">
        {/* Restoran menyusi kelguncha — skeleton (avval faqat "sharh yo'q" ko'rinib, sahifa bo'sh tuyulardi) */}
        {!isStore && dishesLoading && (
          <div className="rest-section" aria-busy="true" data-testid="menu-loading">
            <div className="rp-sec__head"><span className="rest-row__sk rest-row__sk--title" /></div>
            <div className="rest-row no-scrollbar">
              {Array.from({ length: 3 }).map((_, i) => <div key={i} className="rest-row__sk" />)}
            </div>
          </div>
        )}
        {sections.map(([name, list]) => {
          // Chegirmalar — jonli slayder (Lokma Market bilan bir xil), faqat do'konda
          if (name === SALE_TAB) {
            const onOpenSale = (d) => {
              if (!isOpen) { haptic(); showClosed({ name: restaurant?.name, ...alertInfo }); return; }
              setModalDish(d);
            };
            const emojiOf = (d) => marketCatMap.get(d.marketCategory)?.emoji;
            return isStore ? (
              <div key={name} id={`sec-${name}`} className="rest-section">
                <StoreSaleSlider restaurantId={id} title={t('saleTab')} attach={attachMeta} isOpen={isOpen} emojiOf={emojiOf} onOpen={onOpenSale} />
              </div>
            ) : (
              <div key={name} id={`sec-${name}`} className="rest-section">
                <DiscountSlider
                  title={t('discountedDishes')}
                  items={list}
                  loading={dishesLoading}
                  closedIds={isOpen ? undefined : new Set(list.map((d) => String(d._id || d.id)))}
                  emojiOf={() => '🍽️'}
                  onOpen={onOpenSale}
                />
              </div>
            );
          }
          if (name === CATS_TAB) {
            return (
              <div key={name} id={`sec-${name}`} className="rest-section">
                {openCat ? (
                  <div key={openCat.id} className="scat-view">
                    <StoreCategoryHead card={openCat} onBack={closeCat} backLabel={t('storeCatBack')} countLabel={catCount} />
                    <StoreMenuSection
                      restaurantId={id}
                      sectionKey={openCat.section}
                      name={openCat.label}
                      count={openCat.count}
                      eager
                      priorityCount={4}
                      expanded
                      canExpand={false}
                      hideHead
                      attach={attachMeta}
                      onOpen={setModalDish}
                      addLabel={t('addToCart')}
                      disabled={!isOpen}
                      onDisabledTap={() => showClosed({ name: restaurant?.name, ...alertInfo })}
                    />
                  </div>
                ) : (
                  <>
                    <StoreCatsTitle title={t('storeCategoriesTitle')} />
                    <StoreCategoryGrid cards={gridCards} onPick={pickCat} countLabel={catCount} loading={!menuIndex || !market} />
                  </>
                )}
              </div>
            );
          }
          if (name === REVIEWS_TAB) {
            return (
              <div key={name} id={`sec-${name}`} className="rest-section rest-reviews">
                <div className="rest-section__title">{t('customerReviewsTitle')}</div>

                {restIsPreview ? null : restaurantReviews.length === 0 ? (
                  <div className="rest-reviews__empty">
                    Hozircha sharh yo&apos;q. Birinchi bo&apos;lib baho bering!
                  </div>
                ) : (
                  <>
                    {/* Jamlanma: o'rtacha baho va taqsimot */}
                    <ReviewSummary reviews={restaurantReviews} />

                    <div className="rest-reviews__list">
                      {restaurantReviews.map((rv, i) => (
                        <div key={rv.id || i} className="review-card">
                          <div className="review-card__head">
                            <div className="review-card__author">
                              {rv.photoUrl ? (
                                <img src={rv.photoUrl} alt="" className="review-card__avatar" />
                              ) : (
                                <div className="review-card__avatar">
                                  {(rv.name || 'M').split(' ').map((w) => w[0]).join('').slice(0, 2)}
                                </div>
                              )}
                              <span className="review-card__name">{rv.name}</span>
                            </div>
                            <span className="review-card__date">{rv.date}</span>
                          </div>
                          <div className="review-card__stars">
                            {[1, 2, 3, 4, 5].map((n) => (
                              <Icon key={n} name="star" size={13}
                                color={n <= rv.rating ? 'var(--brand)' : '#4A4A4E'}
                                style={n <= rv.rating ? { fill: 'var(--brand)' } : {}} />
                            ))}
                          </div>
                          {rv.comment && <div className="review-card__text">{rv.comment}</div>}
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            );
          }
          const isExpanded = expanded[name] ?? defaultExpanded;
          // DO'KON: bo'lim o'z sahifalari bilan (skeleton → 24 ta → surilganda/tushilganda davomi)
          if (isStore && !Array.isArray(list)) {
            if (list.loading) {
              return (
                <div key={name} id={`sec-${name}`} className="rest-section">
                  <div className="rp-sec__head"><span className="rest-row__sk rest-row__sk--title" aria-hidden="true" /></div>
                  {indexError ? (
                    <div className="rest-more-error" role="alert"><span>Yuklab bo&apos;lmadi</span><button type="button" onClick={() => refetchIndex()}>Qayta urinish</button></div>
                  ) : (
                    <div className="rest-row no-scrollbar" aria-busy="true">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="rest-row__sk" />)}</div>
                  )}
                </div>
              );
            }
            return (
              <StoreMenuSection
                key={name}
                restaurantId={id}
                sectionKey={list.key}
                name={name}
                count={list.count}
                eager={dishSectionNames.indexOf(name) < 2}
                priorityCount={dishSectionNames.indexOf(name) === 0 ? 4 : 0}
                expanded={isExpanded}
                canExpand={list.count > 3}
                onToggle={() => toggleSection(name)}
                expandLabel={t('marketViewAll')}
                collapseLabel={t('restCollapse')}
                attach={attachMeta}
                onOpen={setModalDish}
                addLabel={t('addToCart')}
                disabled={!isOpen}
                onDisabledTap={() => showClosed({ name: restaurant?.name, ...alertInfo })}
              />
            );
          }
          const canExpand = !(dishesLoading || catsLoading) && list.length > 3;
          return (
            <div key={name} id={`sec-${name}`} className="rest-section">
              <div className="rp-sec__head">
                <h2 className="rp-sec__title">{name}</h2>
                <span className="rp-sec__count">{list.length}</span>
                {canExpand && (
                  <button type="button" className="rp-sec__all" onClick={() => toggleSection(name)} aria-expanded={isExpanded}>
                    {isExpanded ? t('restCollapse') : t('marketViewAll')}
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={isExpanded ? { transform: 'rotate(-90deg)' } : undefined}><path d="M9 5l7 7-7 7" /></svg>
                  </button>
                )}
              </div>

              {/* Gorizontal slayd — har kategoriya o'z qatorida.
                  Vertikal ro'yxatda bitta kategoriya butun ekranni
                  egallab, qolganini topish uchun uzoq surish
                  kerak edi. */}
              <div className={isExpanded && !(dishesLoading || catsLoading) ? 'rest-grid' : 'rest-row no-scrollbar'} role="group" aria-label={name} tabIndex={isExpanded ? undefined : 0}>
                {dishesLoading || catsLoading
                  ? Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className="rest-row__sk" />
                    ))
                  : list.map((d, i) => <DishScrollCard
                      key={d.id || d._id}
                      dish={d}
                      priority={i < 4 && dishSectionNames.indexOf(name) === 0}
                      onClick={setModalDish}
                      showRestaurant={false}
                      showFav
                      showCurrency
                      photoAspect="1 / 0.85"
                      addLabel={t('addToCart')}
                      disabled={!isOpen}
                      onDisabledTap={() => showClosed({
                        name: restaurant?.name,
                        ...alertInfo,
                      })}
                    />)}
              </div>
            </div>
          );
        })}
      </div>

      {/* Do'kon: pastda faqat minimal buyurtma + savat paneli (menyu o'rnida); restoran — avvalgidek */}
      {isStore ? (
        <StoreCheckout restaurantId={restaurant.id || restaurant._id || id} minOrder={minOrder} nearMin={hasNear ? near.minOrderAmount : null} pending={restIsPreview && restaurant.minOrderAmount == null} />
      ) : (
        <>
          <CartBar />
          <BottomNav />
        </>
      )}
      {modalDish && (
        <DishModal
          dish={modalDish}
          restaurant={restaurant}
          onClose={() => setModalDish(null)}
          onClosedAlert={showClosed}
        />
      )}

      <ClosedAlert info={closedInfo} onClose={hideClosed} />

      {infoOpen && (
        <RestaurantInfoSheet
          restaurant={restaurant}
          onClose={() => setInfoOpen(false)}
          onRoute={isStore && hasCoords ? openRoute : undefined}
        />
      )}
    </div>
  );
}

/**
 * Sharhlar jamlanmasi — o'rtacha baho va yulduzlar taqsimoti.
 *
 * Yalpi ro'yxatdan oldin turadi: mijoz "umuman qanday" degan
 * savolga bir qarashda javob oladi, keyin tafsilotga tushadi.
 */
function ReviewSummary({ reviews }) {
  const total = reviews.length;
  const sum = reviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
  const avg = total ? sum / total : 0;

  // 5 dan 1 gacha — har bahoga nechta sharh
  const buckets = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: reviews.filter((r) => Number(r.rating) === star).length,
  }));

  return (
    <div className="rev-sum">
      <div className="rev-sum__score">
        <div className="rev-sum__avg">{avg.toFixed(1)}</div>
        <div className="rev-sum__stars">
          {[1, 2, 3, 4, 5].map((n) => (
            <Icon key={n} name="star" size={12}
              color={n <= Math.round(avg) ? 'var(--brand)' : '#4A4A4E'}
              style={n <= Math.round(avg) ? { fill: 'var(--brand)' } : {}} />
          ))}
        </div>
        <div className="rev-sum__count">{total} ta baho</div>
      </div>

      <div className="rev-sum__bars">
        {buckets.map(({ star, count }) => (
          <div key={star} className="rev-sum__row">
            <span className="rev-sum__star">{star}</span>
            <span className="rev-sum__track">
              <span
                className="rev-sum__fill"
                style={{ width: total ? `${(count / total) * 100}%` : 0 }}
              />
            </span>
            <span className="rev-sum__n">{count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Do'kon chegirmalari: faqat birinchi sahifa (slayder 10 tagacha ko'rsatadi) — butun ro'yxat yuklanmaydi. */
function StoreSaleSlider({ restaurantId, title, attach, isOpen, emojiOf, onOpen }) {
  const { data, isLoading } = useStoreMenuSection(restaurantId, '__sale__', true);
  const items = useMemo(() => (data?.pages?.[0]?.items || []).map(attach), [data, attach]);
  const closedIds = useMemo(() => (isOpen ? undefined : new Set(items.map((d) => String(d._id || d.id)))), [isOpen, items]);
  return <DiscountSlider title={title} items={items} loading={isLoading} closedIds={closedIds} emojiOf={emojiOf} onOpen={onOpen} />;
}
