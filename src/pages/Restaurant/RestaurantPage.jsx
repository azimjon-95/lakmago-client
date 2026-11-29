import { isFreeDelivery, hasDeliveryTerms } from '@/lib/deliveryInfo';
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
import { RestaurantHero, RestaurantIdentity, RestaurantStats, ReserveBanner } from '@/components/RestaurantPage/RestaurantHeader';
import { SectionChips } from '@/components/RestaurantPage/SectionChips';
import { brandVars } from '@/lib/restaurantUi';
import { RestaurantInfoSheet } from '@/components/RestaurantInfoSheet';
import { useI18n } from '@/i18n';
import { marketCatLabel } from '@/data/market';
import { DiscountSlider } from '@/components/MarketSlider/DiscountSlider';
import { useUser } from '@/store/user';
import { haptic, getTelegram } from '@/lib/telegram';
import { useClosedAlert, useOpenStatus } from '@/hooks/useOpenStatus';
import { ClosedAlert } from '@/components/ClosedAlert';
import { useRestaurant, useDishes, useMarketCategories, useStoreMenuIndex, useStoreMenuSection } from '@/hooks/queries';
import { StoreMenuSection } from '@/components/RestaurantPage/StoreMenuSection';
import { api } from '@/api';
import './Restaurant.css';

const REVIEWS_TAB = '__reviews__';
const SALE_TAB = '__sale__';
// Dŏkon bŏlimlari hali kelmagan — nomsiz skeleton (avval "Boşqa mahsulotlar" deb çiqib, çalğitardi)
const LOADING_SECTION = '__loading__';
// Dŏkon qoidasi — server services/storeRules.js bilan bir xil (eski serverda isStore bŏlmasa ham)

export function RestaurantPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { t, lang } = useI18n();
  const [modalDish, setModalDish] = useState(null);
  // Sevimlilar — localStorage'da saqlanadi.
  // Selector primitiv (boolean) qaytarishi shart: massiv qaytarilsa
  // har render'da yañi havola bŏlib, çeksiz qayta render bŏladi.
  const toggleFavorite = useUser((st) => st.toggleFavorite);
  const isFav = useUser((st) =>
    Boolean(st.user.favorites?.restaurants?.includes(id)));
  const [infoOpen, setInfoOpen] = useState(false);
  const { closedInfo, showClosed, hideClosed } = useClosedAlert();

  const highlightHandled = useRef(false);

  /*
   * Kartadan keliñanda (RestaurantCard/MarketStoreCard) — rŏyxatdagi restoran ma'lumoti.
   * Sahifa server javobini kutmasdan şu bilan çiziladi va menyu sŏrovi darhol boshlanadi.
   * Birinçi render'da bir marta olinadi: keyin location.state tozalansa ham (highlightDish) yŏqolmaydi.
   */
  const [previewRestaurant] = useState(() => location.state?.preview || null);

  // Real data — TanStack Query
  const { data: restaurant, isLoading: restLoading, error: restError, isPlaceholderData: restIsPreview } = useRestaurant(id, previewRestaurant);
  // Şarhlar faqat tŏliq javobda bor (kartadagi preview'da yŏq)
  const restaurantReviews = restaurant?.reviews || [];

  /*
   * DŎKON (Lokma Market): menyu Lokma Go taom kategoriyalari (Milliy taom, Osh...) bilan
   * EMAS, Market kategoriyalari (Mevalar, Sut, Gŏsht...) bŏyiça guruhlanadi, tepada
   * "Çegirmalar". Kategoriyalar rŏyxati serverdan (GET /market/categories).
   */
  const isStore = isStoreRestaurant(restaurant);
  /*
   * RESTORAN: butun menyu bir sŏrovda (odatda ~100 ta). DŎKON: 2000+ mahsulot bŏlişi mumkin — şuniñ uçun
   * faqat bŏlimlar rŏyxati (yengil) olinadi, mahsulotlar har bŏlim ekraña yaqinlaşganda sahifa-sahifa
   * (components/RestaurantPage/StoreMenuSection.jsx). Dŏkonda butun rŏyxat HEÇ QAÇON bir yŏla sŏralmaydi.
   */
  const { data: rawDishes = [], isLoading: dishesLoading } = useDishes(restaurant && !isStore ? id : '');
  const { data: menuIndex, isError: indexError, refetch: refetchIndex } = useStoreMenuIndex(id, isStore);
  const indexLoading = isStore && !menuIndex && !indexError;
  // Havola orqali kirilganda ham bŏlim mazmuña mos bŏladi (dŏkon → Market, restoran → Go): rañlar, pastki menyu, "Назад"
  useSyncSection(restaurant ? isStore : undefined);
  const goBack = useBack();
  const { data: market } = useMarketCategories(isStore);
  const catsLoading = isStore && !market;
  const marketCatMap = useMemo(() => new Map((market?.categories || []).map((c) => [c.value, c])), [market]);

  // Iş vaqti har daqiqada qayta hisoblanadi: restoran oçilganda
  // sahifa ŏzi jonlanadi, mijoz yañilaşi şart emas
  const { isOpen, hoursLabel, offToday, daysLabel, alertInfo, manualClosed, closedReason } = useOpenStatus(restaurant);

  // Bŏş ma'lumotlar kŏrsatilmasin — element umuman çizilmaydi
  // Oyna içida kŏrsatişga biror narsa bormi
  //
  // `restaurant?.phone` ATAYLAB olib taşlandi: server endi bu
  // maydonni umuman qaytarmaydi (controllers/catalog.js,
  // xavfsizlik tuzatishi) — restoranning shaxsiy telefon
  // raqami mijoz brauzeriga tuşmasin uchun.
  const hasInfo = Boolean(
    restaurant?.openTime || restaurant?.closeTime || restaurant?.legalName ||
    restaurant?.legalAddress || restaurant?.inn || restaurant?.address ||
    restaurant?.minOrderAmount > 0 ||
    restaurant?.serviceFeePercent > 0 || hasDeliveryTerms(restaurant),
  );

  /*
   * ═══ RESTORAÑAÇA YŎNALIŞ ═══
   *
   * Koordinatalar bŏlmasa tugma UMUMAN kŏrsatilmaydi. Sabab:
   * koordinatasiz Yandex faqat qidiruv oynasini oçardi va
   * mijozda "bosdim, heç narsa bŏlmadi" degan taassurot
   * qolardi. Işlamaydigan tugmadan kŏra yŏq tugma yaxshi.
   */
  const hasCoords = Number.isFinite(restaurant?.lat) && Number.isFinite(restaurant?.lng);

  const openRoute = () => {
    if (!hasCoords) return;
    haptic();

    const dest = `${restaurant.lat},${restaurant.lng}`;

    /*
     * `rtext=~` — boşlaniş nuqtasi BŎŞ qoldiriladi.
     *
     * Mijozniñ joylaşuvini ŏzimiz sŏrab, uzatişimiz ham
     * mumkin edi, lekin bu yomonroq: brauzer ruxsat sŏraydi,
     * mijoz kutadi, rad etsa esa umuman ishlamaydi. Bŏş
     * qoldirilsa Yandex ŎZI joriy joylaşuvni oladi — u
     * allaqaçon ruxsatga ega va aniqroq ishlaydi.
     *
     * `rtt=auto` — avtomobil yŏnalişi (kuryer emas, mijoz
     * ŏzi borişi uçun).
     */
    const url = `https://yandex.uz/maps/?rtext=~${dest}&rtt=auto&z=16`;

    const tg = getTelegram();
    try {
      if (tg?.openLink) { tg.openLink(url); return; }
    } catch { /* zaxira quyida */ }
    window.open(url, '_blank', 'noopener');
  };

  // Taomlarga restoran meta'sini biriktiramiz (savatга tŏğri ŏtişi uçun)
  const attachMeta = useCallback((d) => ({
    ...d,
    // Savat aynan şu maydon bŏyiça guruhlaydi — bŏlmasa buyurtma yaratilmaydi
    restaurantId: d.restaurantId || restaurant?.id || restaurant?._id || id,
    restaurantName: restaurant?.name,
    restaurantTint: restaurant?.tint,
    restaurantIcon: restaurant?.icon,
    restaurantDeliveryMin: restaurant?.deliveryMin,
    restaurantDeliveryMax: restaurant?.deliveryMax,
    restaurantDeliveryFee: restaurant?.deliveryFee,
    // Naqd qabul qilinadimi — savatda tŏlov tanlovi uçun
    restaurantCashEnabled: restaurant?.cashEnabled,
  }), [restaurant, id]);
  const restaurantDishes = useMemo(() => rawDishes.map(attachMeta), [rawDishes, attachMeta]);

  const sections = useMemo(() => {
    if (isStore) {
      // Bŏlimlar rŏyxati/kategoriyalar hali kelmagan — vaqtinça bitta skeletonli guruh
      if (!market || !menuIndex) return [[LOADING_SECTION, { key: '__loading__', count: 0, loading: true }], [REVIEWS_TAB, []]];
      const byKey = new Map((menuIndex.sections || []).map((s) => [s.key, s.count]));
      const out = [];
      if (menuIndex.sale > 0) out.push([SALE_TAB, { key: '__sale__', count: menuIndex.sale }]);
      // Market kategoriyalari — serverdagi (barcha dŏkonda bir xil) tartibda
      (market.categories || []).forEach((c) => {
        const n = byKey.get(c.value);
        if (n > 0) { out.push([`${c.emoji} ${marketCatLabel(c, lang)}`, { key: c.value, count: n }]); byKey.delete(c.value); }
      });
      // Rŏyxatda yŏq (eski/boshqa) kalitlar — ŏz nomi bilan; kategoriyasizlar — oxirida
      byKey.forEach((n, key) => { if (key !== '__other__' && n > 0) out.push([key, { key, count: n }]); });
      if (byKey.get('__other__') > 0) out.push([t('otherProducts'), { key: '__other__', count: byKey.get('__other__') }]);
      out.push([REVIEWS_TAB, []]);
      return out;
    }
    /*
     * Taomlar platformaniñ YAGONA kategoriyalari bŏyiça
     * guruhlanadi (Milliy taom, Oş, Shashlik...), restoran
     * ŏzi yozgan erkin "section" matni bŏyiça emas.
     *
     * Sabab: har restoran ŏz bilganiça yozadi ("bambuk",
     * "ddb", "zakuska") va mijoz uçun bu heç narsa
     * anglatmaydi. Kategoriya esa taom qŏşilganda rŏyxatdan
     * tanlanadi, ya'ni doim tuşunarli va bir xil.
     *
     * Tartib ham CATEGORIES rŏyxatidagidek — barça restoranda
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

    // Qolganlari (kategoriyasi yŏq yoki rŏyxatda yŏq) — oxirida
    const rest = [];
    byId.forEach((items) => rest.push(...items));
    if (rest.length) map.set('Boşqa', rest);
    // Bŏş kategoriya kŏrsatilmaydi — taomi yŏq bŏlim
    // tabda ham, rŏyxatda ham çiqmasligi kerak
    const list = Array.from(map.entries()).filter(([, items]) => items.length > 0);
    list.push([REVIEWS_TAB, []]);
    return list;
  }, [restaurantDishes, isStore, market, menuIndex, lang, t]);

  // Ulaşilган havola bilan kelinса (highlightDish) — ŏşa taomni avtomatik oçamiz
  useEffect(() => {
    const targetId = location.state?.highlightDish;
    if (!targetId || highlightHandled.current) return;
    // Dŏkon: mahsulotlar sahifa-sahifa — ulaşilgan mahsulot tŏğridan-tŏğri olinadi (butun rŏyxat kerak emas)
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
      // Kичик keçikiş bilan oçamiz (sahifa render bŏlib ulgursin)
      setTimeout(() => setModalDish(dish), 300);
      // State'ни tozalaymiz (qayta oçilmasligi uçun)
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [restaurantDishes, location.state, location.pathname, navigate, isStore, restaurant, attachMeta]);

  const [active, setActive] = useState('');
  // "Barçasini kŏriş": bŏlim karuseldan 2 ustunli setkaga yoyiladi (tanlanmagan bŏlsa — standart qoida pastda)
  const [expanded, setExpanded] = useState({});
  const tabsRef = useRef(null);
  // Bosilgandan keyin kuzatuvçi darhol boşqa bŏlimga
  // ŏtkazib yubormasligi uçun qisqa muddat tŏxtatiladi
  const lockRef = useRef(0);

  /*
   * MENYU KŎRINIŞI — hamma restoranda BIR XIL: har bŏlim gorizontal karusel + "Barçasini kŏriş".
   * Bŏlimlar 1–2 ta bŏlsa karusel boşidan YOYILGAN (2 ustunli setka) — sahifada bŏş joy bor, suriş şart emas.
   * Mijoz istalgan bŏlimni "Barçasini kŏriş" / "Yiğiş" bilan almaştira oladi.
   */
  const dishSectionNames = sections.filter(([name]) => name !== REVIEWS_TAB && name !== SALE_TAB).map(([name]) => name);
  const dishSections = dishSectionNames.length;
  const defaultExpanded = dishSections > 0 && dishSections <= 2;
  const toggleSection = (name) => { haptic(); setExpanded((m) => ({ ...m, [name]: !(m[name] ?? defaultExpanded) })); };

  function scrollTo(name) {
    setActive(name);
    lockRef.current = Date.now() + 700;
    document.getElementById(`sec-${name}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /**
   * Aylantirilganda joriy bŏlim ŏzi belgilanadi (Yandex Eda kabi).
   * Avval faol tab faqat bosilganda ŏzgarardi — pastga surilganda
   * yuqorida notŏğri bŏlim yonib turardi.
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
        // Ekranniñ yuqori qismidagi eñ birinçi bŏlim
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) setActive(visible.target.id.replace('sec-', ''));
      },
      // Tepadagi yopişqoq panel ostidagi tor "ŏqiş çiziği"
      { rootMargin: '-96px 0px -70% 0px', threshold: 0 },
    );

    nodes.forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, [sections]);

  /*
   * Dŏkon bŏlimlari kelgan zahoti faol bŏlim tozalanadi va çiplar boşiga qaytadi:
   * yuklaniş paytida sahifa qisqa bŏlib, "Şarhlar" faol bŏlib qolardi va bŏlimlar
   * kelganda çiplar qatori oxiriga surilgan holda turardi.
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

  /** Faol chip gorizontal rŏyxatda kŏrinib tursin. */
  useEffect(() => {
    if (!active || !tabsRef.current) return;
    const chip = tabsRef.current.querySelector('[data-on="1"]');
    if (chip) chip.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }, [active]);

  if (restLoading) {
    return <div className="app-shell rest-loading"><div className="spinner" /></div>;
  }

  // Xato yoki topilmadi — tuşunarli xabar va çiqiş yŏli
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
            Qayta uriniş
          </button>
          <button onClick={() => navigate('/')} className="rest-error__btn">
            Boş sahifa
          </button>
        </div>
      </div>
    );
  }

  // Stol bron qiliş: restoranda yoqilgan bŏlsa va bu dŏkon bŏlmasa
  const canReserve = restaurant.reservationEnabled !== false && !isStore;
  // Statistika kartasi: HAR DOIM 4 ta teñ ustun (ma'lumot bŏlmasa ustun xiralaşadi). Bepul yetkaziş — birinçi ustun yorliğida
  const freeDelivery = isFreeDelivery(restaurant);
  const hasTime = Number.isFinite(restaurant.deliveryMin) && Number.isFinite(restaurant.deliveryMax);
  const hasRating = restaurant.rating > 0;
  const statItems = [
    {
      key: 'time', tone: 'accent', icon: 'time', disabled: !hasTime,
      value: hasTime ? `${restaurant.deliveryMin}–${restaurant.deliveryMax} ${t('min')}` : '—',
      label: freeDelivery ? `${t('free')} ${t('deliveryLower')}` : t('restDelivery'), accentLabel: freeDelivery,
    },
    { key: 'rating', tone: 'green', icon: 'star', disabled: !hasRating, value: hasRating ? Number(restaurant.rating).toFixed(1) : t('restNoRating'), label: t('restRating'), onClick: () => scrollTo(REVIEWS_TAB) },
    { key: 'route', tone: 'accent', icon: 'nav', disabled: !hasCoords, value: t('routeLabel'), label: hasCoords ? t('routeSubLabel') : t('restNoRoute'), onClick: openRoute },
    { key: 'info', tone: 'blue', icon: 'info', disabled: !hasInfo, value: t('termsLabel'), label: t('workingHoursLabel'), onClick: () => { haptic(); setInfoOpen(true); } },
  ];

  return (
    <div className="app-shell restaurant restaurant-page" style={brandVars(restaurant.brandColor)}>
      <RestaurantHero
        restaurant={restaurant}
        isFav={isFav}
        onBack={goBack}
        onFav={() => { haptic(); toggleFavorite('restaurant', id); }}
        onMore={() => { haptic(); setInfoOpen(true); }}
        backLabel={t('back')}
        moreLabel={t('restMore')}
        favLabel={t(isFav ? 'restFavRemove' : 'restFavAdd')}
      />

      {/* Oq varaq: belgi · NOM · holat · statistika · bron — hamma restoranda bir xil dizayn, har biri ŏz ma'lumoti bilan */}
      <div className="rp-sheet">
        <RestaurantIdentity
          restaurant={restaurant}
          isOpen={isOpen}
          offToday={offToday}
          hoursLabel={hoursLabel}
          onHours={() => { haptic(); setInfoOpen(true); }}
          t={t}
        />

        {/* Yopiq bŏlsa sababni aytamiz (ish vaqti/kunlari) */}
        {!isOpen && (
          <div className="rest-closed">
            <Icon name="clock" size={16} color="var(--danger)" />
            <span>
              {manualClosed ? 'Hozir yopiq' : offToday ? 'Bugun işlamaydi (dam oliş kuni)' : 'Hozir yopiq'}
              {manualClosed && closedReason && <> · {closedReason}</>}
              {hoursLabel && <> · Iş vaqti {hoursLabel}</>}
              {daysLabel && <> · Iş kunlari {daysLabel}</>}
            </span>
          </div>
        )}

        <RestaurantStats items={statItems} />

        {/* Stol bron qiliş — dŏkonda stol yŏq (server isStore beradi; eski serverda kind/category bŏyiça ham yaşiriladi) */}
        {canReserve && <ReserveBanner label={t('reserveTable')} onClick={() => {
          // Lokma admini yopgan restoranda bron qabul qilinmaydi
          if (manualClosed) { haptic(); showClosed({ name: restaurant?.name, ...alertInfo }); return; }
          navigate(`/restaurant/${id}/reserve`);
        }} />}
      </div>

      {/* Bŏlimlar — ikonkali çiplar */}
      <SectionChips
        sections={sections.filter(([name]) => name !== LOADING_SECTION)}
        active={active}
        onPick={scrollTo}
        innerRef={tabsRef}
        kindOf={(name) => (name === REVIEWS_TAB ? 'reviews' : name === SALE_TAB ? 'sale' : 'dish')}
        labelOf={(name) => (name === REVIEWS_TAB ? (restIsPreview ? t('reviewsLabel') : `${t('reviewsLabel')} (${restaurantReviews.length})`) : name === SALE_TAB ? t('saleTab') : name)}
      />

      {/* Menyu + sharhlar */}
      <div className="rest-content">
        {/* Restoran menyusi kelgunça — skeleton (avval faqat "şarh yŏq" kŏrinib, sahifa bŏş tuyulardi) */}
        {!isStore && dishesLoading && (
          <div className="rest-section" aria-busy="true" data-testid="menu-loading">
            <div className="rp-sec__head"><span className="rest-row__sk rest-row__sk--title" /></div>
            <div className="rest-row no-scrollbar">
              {Array.from({ length: 3 }).map((_, i) => <div key={i} className="rest-row__sk" />)}
            </div>
          </div>
        )}
        {sections.map(([name, list]) => {
          // Çegirmalar — jonli slayder (Lokma Market bilan bir xil), faqat dŏkonda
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
                  title={t('saleTab')}
                  items={list}
                  loading={dishesLoading || catsLoading}
                  closedIds={isOpen ? undefined : new Set(list.map((d) => String(d._id || d.id)))}
                  emojiOf={emojiOf}
                  onOpen={onOpenSale}
                />
              </div>
            );
          }
          if (name === REVIEWS_TAB) {
            return (
              <div key={name} id={`sec-${name}`} className="rest-section rest-reviews">
                <div className="rest-section__title">{t('customerReviewsTitle')}</div>

                {restIsPreview ? null : restaurantReviews.length === 0 ? (
                  <div className="rest-reviews__empty">
                    Hozirça şarh yŏq. Birinçi bŏlib baho beriñ!
                  </div>
                ) : (
                  <>
                    {/* Jamlanma: ŏrtaça baho va taqsimot */}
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
          // DŎKON: bŏlim ŏz sahifalari bilan (skeleton → 24 ta → surilganda/tushilganda davomi)
          if (isStore && !Array.isArray(list)) {
            if (list.loading) {
              return (
                <div key={name} id={`sec-${name}`} className="rest-section">
                  <div className="rp-sec__head"><span className="rest-row__sk rest-row__sk--title" aria-hidden="true" /></div>
                  {indexError ? (
                    <div className="rest-more-error" role="alert"><span>Yuklab bŏlmadi</span><button type="button" onClick={() => refetchIndex()}>Qayta uriniş</button></div>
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

              {/* Gorizontal slayd — har kategoriya ŏz qatorida.
                  Vertikal rŏyxatda bitta kategoriya butun ekranni
                  egallab, qolganini topiş uçun uzoq suriş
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

      <CartBar />
      <BottomNav />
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
        />
      )}
    </div>
  );
}

/**
 * Şarhlar jamlanmasi — ŏrtaça baho va yulduzlar taqsimoti.
 *
 * Yalpi rŏyxatdan oldin turadi: mijoz "umuman qanday" degan
 * savolga bir qaraşda javob oladi, keyin tafsilotga tushadi.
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

/** Dŏkon çegirmalari: faqat birinçi sahifa (slayder 10 tagaça kŏrsatadi) — butun rŏyxat yuklanmaydi. */
function StoreSaleSlider({ restaurantId, title, attach, isOpen, emojiOf, onOpen }) {
  const { data, isLoading } = useStoreMenuSection(restaurantId, '__sale__', true);
  const items = useMemo(() => (data?.pages?.[0]?.items || []).map(attach), [data, attach]);
  const closedIds = useMemo(() => (isOpen ? undefined : new Set(items.map((d) => String(d._id || d.id)))), [isOpen, items]);
  return <DiscountSlider title={title} items={items} loading={isLoading} closedIds={closedIds} emojiOf={emojiOf} onOpen={onOpen} />;
}
