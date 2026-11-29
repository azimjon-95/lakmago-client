import { useState, useMemo, useCallback, memo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '@/components/Icon';
import { BannerSlider } from '@/components/BannerSlider';
import { RestaurantCard } from '@/components/RestaurantCard';
import { DishScrollCard } from '@/components/DishScrollCard';
import { HomeDishCard } from '@/components/HomeDishCard/HomeDishCard';
import { HomeDishCardSkeleton } from '@/components/HomeDishCard/HomeDishCardSkeleton';
import { DishModal } from '@/components/DishModal';
import { AdModal } from '@/components/AdModal';
import { BottomNav } from '@/components/BottomNav';
import { CartBar } from '@/components/CartBar';
import { LangSwitch } from '@/components/LangSwitch/LangSwitch';
import { RestaurantCardSkeleton, DishScrollCardSkeleton } from '@/components/Skeleton/Skeleton';
import { useUser } from '@/store/user';
import { useT } from '@/i18n';
import { useOpenPartition, useClosedAlert } from '@/hooks/useOpenStatus';
import { ClosedAlert } from '@/components/ClosedAlert';
import { useRestaurants, useTrendingDishes, useBannersQuery, useAllDishes, useBannerAds, useDishFeed, useFeatures } from '@/hooks/queries';
import { HomeSections } from '@/components/HomeSections/HomeSections';
import { PromoInline } from '@/components/PromoModals/PromoInline';
import { useSection } from '@/store/section';
import { isDiscountedDish } from '@/lib/discount';
import { PullToRefresh } from '@/components/PullToRefresh';
import { useRecommendedStream } from '@/hooks/useRecommendedStream';
import { API_BASE, api } from '@/api';
import { AddressFlow } from '@/components/AddressFlow/AddressFlow';
import { CategoryIcon } from '@/components/CategoryIcons/CategoryIcon';
import {
  HOME_CATEGORIES,
  shuffled,
  dishMatchesCategory,
  restaurantMatchesCategory,
  filterByCategory,
} from '@/data/categories';

import { AddressSheet } from '@/components/AddressSheet';
import { DistrictChip, DistrictAddressHint, DistrictStatusHint } from '@/components/DistrictSelector/DistrictSelector';
import './Home.css';
import { placePinned } from '@/lib/restaurantPins';

// Kategoriyalar markaziy rŏyxatdan (src/data/categories.js)

const ROW_LIMIT = 20;

/*
 * Tasma javobi endi { items, nextCursor, hasMore }. Eski şakl (massiv)
 * ham qabul qilinadi — xavfsizlik uchun. Doimiy bŏş massiv: har
 * renderda yañi [] yaratilib, useMemŏlar bekorga qayta hisoblanmasin.
 */
const EMPTY_FEED = [];
const feedItems = (data) => (Array.isArray(data) ? data : data?.items) ?? EMPTY_FEED;

/** Barqaror aralaştiriş: seed bir xil bŏlsa natija ham bir xil. */
function seededShuffle(arr, seed) {
  const a = [...arr];
  let s = Math.floor(seed * 10000);
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Bir kafedan tŏplanmasin — restoran bŏyiça guruhlab, har
 * biridan navbatma-navbat (round-robin) olamiz.
 */
function pickMixed(pool, seed, limit = ROW_LIMIT) {
  if (!pool.length || limit <= 0) return [];
  const byRest = new Map();
  pool.forEach((d, idx) => {
    const key = String(d.restaurantId || d.restaurantName || d.id || d._id || `i${idx}`);
    if (!byRest.has(key)) byRest.set(key, []);
    byRest.get(key).push(d);
  });
  const buckets = [...byRest.values()].map((list, i) => seededShuffle(list, seed + i * 17));
  const queues = seededShuffle(buckets.map((_, i) => i), seed + 99).map((i) => [...buckets[i]]);
  const out = [];
  while (out.length < limit && queues.some((q) => q.length)) {
    for (const q of queues) {
      if (out.length >= limit) break;
      if (q.length) out.push(q.shift());
    }
  }
  return out;
}

/** Id bŏyiça takrorlarni olib taşlaydi (birinchisi qoladi). */
function uniqueById(list) {
  const seen = new Set();
  return list.filter((d) => {
    const id = String(d.id || d._id);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

/**
 * Qator uçun tanlov: avval OÇIQ restoranlar taomlari (aralash),
 * joy qolsa — YOPIQ restoranlarniki (oxirida, «Hozir yopiq» belgisi
 * bilan). Şunday qilib kategoriyadagi bor taom heç qaçon
 * «yŏqolib» qolmaydi, lekin buyurtma berib bŏladiganlari doim
 * birinçi turadi.
 */
function pickOpenFirst({ open, closed }, seed) {
  const first = pickMixed(open, seed, ROW_LIMIT);
  return first.concat(pickMixed(closed, seed + 3, ROW_LIMIT - first.length));
}

/*
 * Bŏlim sarlavhasi — oddiy, toza matn. Avval oranjevа SVG
 * banner ("Super Çegirmalar") işlatilgan edi, lekin
 * murakkabligi (ŏlcham nomuvofiqligi, kartalar ustiga tuşib
 * qolişi) va joylaşuv muammolari tufayli olib taşlandi —
 * endi barça bŏlimlar (shu jumladan çegirmadagi taomlar)
 * bir xil, sodda sarlavha uslubida.
 */
/*
 * `onAction` ixtiyoriy — berilmasa xulq ILGARIGIDEK (oddiy matn,
 * bosilmaydi). Faqat `onAction` berilganda tugmaga aylanadi.
 * Şu sababli "Trend taomlar" bŏlimi (onAction bermaydi) heç
 * qanday ŏzgarişsiz qoladi — faqat "Super Çegirmalar" va
 * "Tavsiya qilamiz" bosiladigan bŏladi.
 */
const SectionHeader = memo(function SectionHeader({ icon, title, action, onAction }) {
  return (
    <div className="home-section-header">
      <div className="home-section-header__title">
        {icon && <Icon name={icon} size={17} color="var(--appetite)" />} {title}
      </div>
      {action && (
        onAction ? (
          <button type="button" onClick={onAction} className="home-section-header__action home-section-header__action--btn">
            {action}
            <Icon name="chevronRight" size={14} color="var(--brand-600)" />
          </button>
        ) : (
          <div className="home-section-header__action">{action}</div>
        )
      )}
    </div>
  );
});

export function HomePage() {
  const navigate = useNavigate();
  const t = useT();
  const user = useUser((s) => s.user);
  const addAddress = useUser((s) => s.addAddress);
  const setDefaultAddress = useUser((s) => s.setDefaultAddress);
  const [category, setCategory] = useState('all');

  /*
   * KATEGORIYALAR ARALAŞTIRILADI — har kirganda boşqaça
   * tartibda.
   *
   * `useMemo(() => ..., [])`: BIR MARTA hisoblanadi, komponent
   * ekraña birinçi çiqqanda (ya'ni sahifa ochilganda/
   * ilova qayta işga tuşganda). Keyiñi qayta renderlarda
   * (masalan foydalanuvçi bir kategoriyani bosganda,
   * `category` holati ŏzgarganda) QAYTA ARALAŞMAYDI —
   * aks holda foydalanuvçi bosgan tugma joyidan siljib,
   * boşqasiga bosilib qolardi.
   *
   * Asl CATEGORIES tartibi buzilmaydi: shuffled() yañi
   * massiv qaytaradi, qidiruv filtri esa hamon sobit
   * tartibdagi rŏyxatdan foydalanadi.
   */
  const categories = useMemo(() => shuffled(HOME_CATEGORIES), []);
  const [modalDish, setModalDish] = useState(null);
  const [showAddressFlow, setShowAddressFlow] = useState(false);
  const [showAddressSheet, setShowAddressSheet] = useState(false);

  // Real data — TanStack Query (cache + background refetch)
  const { data: restaurants = [], isLoading: restLoading, isError: restError, error: restErrorObj, refetch: refetchRest } = useRestaurants();
  const { data: trending = [], isLoading: trendLoading, refetch: refetchTrending } = useTrendingDishes();
  // Reklama bosilganda taomni tŏliq ma'lumoti bilan topiş uçun
  // (Splash oldindan yuklagan keş — qŏşimça sŏrov yŏq)
  const { data: allDishes = [] } = useAllDishes();
  const { data: banners = [], refetch: refetchBanners } = useBannersQuery();
  const { data: bannerAds = [], refetch: refetchAds } = useBannerAds();
  // Lokma Market / Tŏyxonalar tugmalari — server .env ruxsatiga qarab
  const authStatus = useUser((s) => s.authStatus);
  /*
   * Market rejimida "/" ga qaytilsa (buyurtmadan keyin "Boş sahifaga",
   * orqaga va h.k.) — Market boş sahifasiga yŏnaltiriladi. Lokma Gŏga
   * faqat "Lokma Go" tugmasi qaytaradi (u bŏlimni oldin 'gŏ qiladi).
   */
  const inMarket = useSection((s) => s.section === 'market');
  useEffect(() => { if (inMarket) navigate('/market', { replace: true }); }, [inMarket, navigate]);
  const { data: features } = useFeatures(authStatus);

  /*
   * ═══ «SUPER ÇEGIRMALAR» VA «TAVSIYA QILAMIZ» — SERVERDAN ═══
   *
   * Tanlañan kategoriya SERVERGA yuboriladi (/dishes/all?category=)
   * — «Barçasi» sahifasi bilan aynan bir manba. Avval eñ yañi
   * 50 taom mijozda filtrlanardi va kategoriya taomlari ŏşa
   * 50 talikka tuşmasa qatorlar butunlay yŏqolardi.
   */
  const {
    data: discountFeedData, isLoading: discountLoading, refetch: refetchDiscount,
  } = useDishFeed({ discounted: true, category });
  const {
    data: regularFeedData, isLoading: regularLoading, refetch: refetchRegular,
  } = useDishFeed({ discounted: false, category });
  const discountFeed = feedItems(discountFeedData);
  const regularFeed = feedItems(regularFeedData);

  // Boş sahifani pastga tortib yañilaş — barça ma'lumotlarni
  // qayta sŏraydi (sahifa qayta yuklanmaydi, faqat ma'lumot
  // yañilanadi — zamonaviy ilovalar şunday işlaydi)
  // «Tavsiya qilamiz» davomi ham boşidan boşlanadi (useRecommendedStream)
  const [recResetKey, setRecResetKey] = useState(0);
  const handlePullRefresh = useCallback(() => {
    setRecResetKey((n) => n + 1);
    return Promise.all([
      refetchRest(), refetchTrending(), refetchDiscount(), refetchRegular(), refetchBanners(), refetchAds(),
    ]);
  }, [refetchRest, refetchTrending, refetchDiscount, refetchRegular, refetchBanners, refetchAds]);

  // Reklamalar (restoran/taom) oddiy bannerlar bilan BITTA
  // karuselda aralaşadi — foydalanuvçi uçun farqi yŏq, faqat
  // pastki-ŏng burçakda kiçik "Reklama" belgisi bilan
  const [adModal, setAdModal] = useState(null);
  const slidesWithAds = useMemo(() => {
    const adSlides = bannerAds.map((a) => ({
      id: `ad-${a.id}`, isAd: true, imageUrl: a.imageUrl, adData: a,
    }));
    return [...banners, ...adSlides];
  }, [banners, bannerAds]);

  const openAdModal = useCallback((slide) => {
    api.clickAd(slide.adData.id).catch(() => {});
    setAdModal(slide.adData);
  }, []);

  /*
   * ═══ KATEGORIYA BŎYIÇA RESTORANLAR ═══
   *
   * MUAMMO: ilgari faqat `r.category === category` tekşirilardi,
   * ya'ni restoranniñ ŎZ turi. Natijada menyusida 19 ta issiq
   * taom bor restoran "Issiq taomlar" filtrida ÇIQMASDI —
   * uniñ ŏz turi boşqaça belgilañan edi.
   *
   * `dishCategories` — server tayyorlab beradigan rŏyxat:
   * restoran menyusida qaysi kategoriyalarda taom bori.
   *
   * NIMA UÇUN SERVERDAN: avval buni mijozda, /dishes/all
   * asosida hisoblaşga urinildi. Lekin u endpoint
   * SAHIFALAÑAN (20 ta) — restoranniñ taomlari ŏşa
   * rŏyxatga tuşmasa filtr baribir ishlamasdi.
   *
   * Restoran turi ham hisobga olinadi: menyusi hali
   * tŏldirilmagan yañi çoyxona "Çoyxona" filtrida
   * kŏrinib turadi.
   */
  const filtered = useMemo(
    () => filterByCategory(restaurants, category, restaurantMatchesCategory),
    [restaurants, category],
  );

  const filteredTrending = useMemo(
    () => filterByCategory(trending, category, dishMatchesCategory),
    [trending, category],
  );

  const { closedInfo, showClosed, hideClosed } = useClosedAlert();

  /*
   * Ikkala tasma birlaştirilib, çegirma YAGONA qoida bŏyiça
   * (oldPrice > price — kartadagi «−N%» belgisi bilan bir xil)
   * qayta ajratiladi. Bu himoya qatlami:
   *   • çegirmali taom HEÇ QAÇON «Tavsiya qilamiz» ga tuşmaydi;
   *   • server hali yañilanmagan bŏlsa ham (eski isDiscounted
   *     bayroği) boş sahifa tŏğri ishlaydi.
   * Kategoriya ham mijozda qayta tekşiriladi — server kategoriya
   * parametrini e'tiborsiz qoldirsa ham notŏğri taom chiqmaydi.
   */
  const { discountPool, regularPool } = useMemo(() => {
    const merged = uniqueById([...discountFeed, ...regularFeed])
      .filter((d) => dishMatchesCategory(d, category));
    return {
      discountPool: merged.filter(isDiscountedDish),
      regularPool: merged.filter((d) => !isDiscountedDish(d)),
    };
  }, [discountFeed, regularFeed, category]);

  // Oçiq restoranlar taomlari oldinda, yopiqlari — oxirida
  const discountParts = useOpenPartition(discountPool);
  const regularParts = useOpenPartition(regularPool);

  // Har oçilganda tartib ŏzgaradi — sahifa qayta render bŏlganda
  // emas, faqat ilova oçilganda (seed sessiyada saqlanadi)
  const shuffleSeed = useMemo(() => {
    const KEY = 'lokma_shuffle_seed';
    try {
      let v = sessionStorage.getItem(KEY);
      if (!v) {
        v = String(Math.random());
        sessionStorage.setItem(KEY, v);
      }
      return Number(v) || 0.5;
    } catch {
      return Math.random(); // sessionStorage bloklañan bŏlişi mumkin
    }
  }, []);

  // Chegirma — kategoriya + turli restoranlardan, ochiqlari oldinda
  const discountedShown = useMemo(
    () => pickOpenFirst(discountParts, shuffleSeed),
    [discountParts, shuffleSeed],
  );

  // Tavsiya qilamiz — chegirmasizlar, ochiqlari oldinda
  const recommended = useMemo(
    () => pickOpenFirst(regularParts, shuffleSeed + 7),
    [regularParts, shuffleSeed],
  );

  /*
   * «Tavsiya qilamiz» davomi — oxiriga yaqinlaşganda qolgan barça
   * taomlar jimgina qŏşib boriladi. Yuqoridagi 20 taom (recommended)
   * ŎZGARMAYDI. Tafsilot: hooks/useRecommendedStream.js
   */
  const recStream = useRecommendedStream({
    enabled: !regularLoading && recommended.length > 0,
    firstPage: regularFeed,
    firstCursor: regularFeedData?.nextCursor ?? null,
    firstHasMore: Boolean(regularFeedData?.hasMore),
    shown: recommended,
    accept: (d) => !isDiscountedDish(d) && dishMatchesCategory(d, category),
    category,
    resetKey: recResetKey,
    seed: shuffleSeed + 13,
  });

  // Ikkala qatordagi yopiq taomlar (kartada belgi uçun)
  const closedIds = useMemo(
    () => new Set([...discountParts.closedIds, ...regularParts.closedIds]),
    [discountParts.closedIds, regularParts.closedIds],
  );

  // «Barçasi» — tanlañan kategoriya bilan birga oçiladi
  const openDiscover = useCallback((type) => {
    const qs = category !== 'all' ? `?category=${encodeURIComponent(category)}` : '';
    navigate(`/discover/${type}${qs}`);
  }, [category, navigate]);

  const defaultAddress = useMemo(
    () => user.addresses.find((a) => a.id === user.defaultAddressId) ?? user.addresses[0],
    [user.addresses, user.defaultAddressId],
  );

  const openModal = useCallback((d) => setModalDish(d), []);
  const closeModal = useCallback(() => setModalDish(null), []);
  
  /*
   * "Barça restoranlar": tasodifiy (seed bilan) tartib; admin pin qilgan
   * restoranlar (1, 2, 3-ŏrin, muddat bilan) ŏz ŏrniga çiqadi — lib/restaurantPins.js.
   * Pin yŏq bŏlsa tartib avvalgidek (faqat seededShuffle).
   */
  const shuffledRestaurants = useMemo(
    () => placePinned(seededShuffle(filtered, shuffleSeed + 1)),
    [filtered, shuffleSeed],
  );


  // Market rejimi — yŏnaltiriş ketmoqda, Lokma Go sahifasini çizmaymiz
  if (inMarket) return null;

  return (
    <div className="app-shell home">
    <PullToRefresh onRefresh={handlePullRefresh}>
      <header className="home-header">
        <button onClick={() => (user.addresses.length ? setShowAddressSheet(true) : setShowAddressFlow(true))} className="home-header__addr">
          <span className="home-header__addr-label">
            <Icon name="pin" size={12} color="var(--brand)" /> {t('deliveryAddress')}
          </span>
          <span className="home-header__addr-value">
            {/* Uzun manzil qŏlda kesilmaydi — CSS (text-overflow: ellipsis) ekran keñligiga qarab qisqartiradi */}
            <span className="home-header__addr-text">{defaultAddress ? `${defaultAddress.title}, ${defaultAddress.address}` : t('address')}</span>
            <Icon name="chevronDown" size={13} color="var(--muted)" />
          </span>
        </button>
        {/* Ŏñ kapsula: tuman tanlagiçi | 🌐 til. Tuman flag/server ŏçiq bŏlsa çizilmaydi — kapsulada faqat 🌐 qoladi */}
        <div className="home-header__capsule">
          <DistrictChip />
          <LangSwitch compact iconOnly />
        </div>
      </header>
      {/* GPS boşqa tumanni kŏrsatsa — saqlañan manzil ŎZGARMAYDI, faqat eslatma (bosilsa manzil tanlanadi) */}
      {/* Avtomatik aniqlaş tuman qŏya olmadi (hudud taşqarisi / çegara) — jim qolmaydi, tanlaşni taklif qiladi */}
      <DistrictStatusHint />
      <DistrictAddressHint
        address={defaultAddress}
        onOpenAddresses={() => (user.addresses.length ? setShowAddressSheet(true) : setShowAddressFlow(true))}
      />

      <BannerSlider banners={slidesWithAds} onAdClick={openAdModal} shuffleKey={recResetKey} />

      <HomeSections market={Boolean(features?.market)} wedding={Boolean(features?.wedding)} />
      <PromoInline />

      <div className="home-categories no-scrollbar">
        {categories.map((c) => (
          <button
            key={c.id}
            onClick={() => setCategory((cur) => (cur === c.id ? 'all' : c.id))}
            className={`home-cat ${category === c.id ? 'is-active' : ''}`}
          >
            <span className="home-cat__art">
              <CategoryIcon name={c.art} id={c.id} img={c.img} size={52} />
            </span>
            <span className="home-cat__label">{c.key ? t(c.key) : c.label}</span>
          </button>
        ))}
      </div>

      {/* Trend taomlar */}
   {(trendLoading || filteredTrending.length > 0) && (
        <>
          <SectionHeader icon="flame" title={t('trendingDishes')} action={t('all')} />
          <div className="home-scroll-row no-scrollbar">
            {trendLoading
              ? Array.from({ length: 4 }).map((_, i) => <DishScrollCardSkeleton key={i} />)
              : filteredTrending.map((d) => (
                      <DishScrollCard key={d.id || d._id} dish={d} onClick={openModal} />
              ))}
          </div>
        </>
      )}

      {/* Çegirmadagi taomlar — tanlañan kategoriya bŏyiça */}
      {(discountLoading || discountedShown.length > 0) && (
        <>
          <SectionHeader
            icon="discount"
            title={t('discountedDishes')}
            action={t('all')}
            onAction={() => openDiscover('discount')}
          />
          <div className="home-dishes-row home-dishes-row--cards no-scrollbar">
            {discountLoading
              ? Array.from({ length: 4 }).map((_, i) => <HomeDishCardSkeleton key={i} />)
              : discountedShown.map((d) => (
                  <HomeDishCard
                    variant="discount"
                    key={d.id || d._id}
                    dish={d}
                    onClick={openModal}
                    closed={closedIds.has(String(d.id || d._id))}
                  />
                ))}
          </div>
        </>
      )}

      {/* Tavsiya qilamiz — faqat çegirmasiz taomlar, kategoriya bŏyiça */}
      {(regularLoading || recommended.length > 0) && (
        <>
          <SectionHeader
            title={t('recommended')}
            action={t('all')}
            onAction={() => openDiscover('recommended')}
          />
          <div className="home-dishes-row home-dishes-row--cards no-scrollbar" ref={recStream.rowRef}>
            {regularLoading
              ? Array.from({ length: 4 }).map((_, i) => <HomeDishCardSkeleton key={i} />)
              : recommended.map((d) => (
                  <HomeDishCard
                    variant="recommend"
                    key={d.id || d._id}
                    dish={d}
                    onClick={openModal}
                    closed={closedIds.has(String(d.id || d._id))}
                  />
                ))}
            {/* Davomi — oxiriga qŏşib boriladi, mavjud kartalar joyidan qimirlamaydi */}
            {!regularLoading && recStream.extra.map((d) => (
              <HomeDishCard
                variant="recommend"
                key={d.id || d._id}
                dish={d}
                onClick={openModal}
                closed={recStream.closedIds.has(String(d.id || d._id))}
              />
            ))}
            {recStream.loading && Array.from({ length: 2 }).map((_, i) => <HomeDishCardSkeleton key={`more-${i}`} />)}
            {/*
              Kuzatuvçi nuqta DOIM çiziladi (hasMore'ga boğlanmagan):
              aks holda tasma tugab, keyin kategoriya almaşsa u yañi
              element bŏlib qaytadi va observer eskisini kuzatib qoladi.
              Davomi yŏqligini loadMore ŏzi biladi.
            */}
            {!regularLoading && (
              <span ref={recStream.sentinelRef} className="home-dishes-row__sentinel" aria-hidden="true" />
            )}
          </div>
        </>
      )}

      {/* Barça restoranlar */}
      <h2 className="home-restaurants-title">{t('allRestaurants')}</h2>
      <div className="home-restaurants">
        {restLoading ? (
          Array.from({ length: 4 }).map((_, i) => <RestaurantCardSkeleton key={i} />)
        ) : restError ? (
          <div className="home-error">
            <div className="home-error__icon">📡</div>
            <div className="home-error__title">{t('dataLoadFailed')}</div>
            <div className="home-error__text">
              {restErrorObj?.kind === 'network'
                ? t('networkErrorMsg')
                : `${t('serverNoResponse')}${restErrorObj?.status ? ` (${restErrorObj.status})` : ''}.`}
            </div>
            <button onClick={() => refetchRest()} className="home-error__btn">{t('retry')}</button>
            <details className="home-error__details">
              <summary>{t('technicalInfo')}</summary>
              <div className="home-error__code">
                <div>API: {API_BASE}</div>
                {restErrorObj?.kind && <div>{t('debugType')}: {restErrorObj.kind}</div>}
                {restErrorObj?.status && <div>{t('debugCode')}: {restErrorObj.status}</div>}
                {restErrorObj?.detail && <div>{t('debugDetail')}: {restErrorObj.detail}</div>}
              </div>
            </details>
          </div>
        ) : shuffledRestaurants.length > 0 ? (
  shuffledRestaurants.map((r) => (
    <RestaurantCard
      key={r.id || r._id}
      restaurant={r}
      showPin
    />
  ))
) : (
  <div className="home-empty">{t('empty')}</div>
)}
      </div>

      <div style={{ flex: 1 }} />
    </PullToRefresh>

      {/* CartBar/BottomNav ATAYLAB PullToRefresh TAŞQARISIDA —
          pastga tortilganda faqat kontent (tepadagi) siljişi
          kerak, pastki navigatsiya joyida qotib turişi kerak.
          Aks holda butun ekran (nav bilan birga) bir vaqtda
          siljib, "hammasi qayta yuklanayotgandek" noxuş
          taassurot berardi. */}
      <CartBar />
      <BottomNav />

      {modalDish && (
        <DishModal
          dish={modalDish}
          onClose={closeModal}
          onClosedAlert={showClosed}
        />
      )}
      <ClosedAlert info={closedInfo} onClose={hideClosed} />

      {/* Saqlañan manzillar rŏyxati (bor bŏlsa) */}
      {showAddressSheet && (
        <AddressSheet
          addresses={user.addresses}
          selectedId={user.defaultAddressId}
          onSelect={(id) => { setDefaultAddress(id); setShowAddressSheet(false); }}
          onAdd={() => { setShowAddressSheet(false); setShowAddressFlow(true); }}
          onClose={() => setShowAddressSheet(false)}
        />
      )}

      {/* Yañi manzil qŏşiş oqimi */}
      {showAddressFlow && (
        <AddressFlow
          onSave={(addr) => addAddress(addr)}
          onClose={() => setShowAddressFlow(false)}
        />
      )}

      {/* Restoran/taom reklamasi bosilganda — havola emas, şu
          modal oçiladi (dastur içida qoladi) */}
      {adModal && (
        <AdModal
          ad={adModal}
          onClose={() => setAdModal(null)}
          onOpenDish={(dish) => {
            setAdModal(null);
            const pool = [...discountFeed, ...regularFeed, ...allDishes];
            const found = pool.find((d) => String(d.id || d._id) === String(dish.id));
            openModal(found || dish);
          }}
          onOpenRestaurant={(restaurantId) => {
            setAdModal(null);
            navigate(`/restaurant/${restaurantId}`);
          }}
        />
      )}
    </div>
  );
}
