import { forgetHome } from '@/lib/lastHome';
import { useState, useMemo, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Icon } from '@/components/Icon';
import { DishModal } from '@/components/DishModal';
import { BottomNav } from '@/components/BottomNav';
import { CartBar } from '@/components/CartBar';
import { RestaurantCardSkeleton } from '@/components/Skeleton/Skeleton';
import { DiscountSlider } from '@/components/MarketSlider/DiscountSlider';
import { ClosedAlert } from '@/components/ClosedAlert';
import { MarketCatSlider } from '@/components/MarketCatSlider/MarketCatSlider';
import { useClosedAlert, useOpenPartition } from '@/hooks/useOpenStatus';
import { useFeatures, useMarketCategories, useMarketStores, useMarketBanners } from '@/hooks/queries';
import { BannerSlider } from '@/components/BannerSlider';
import { HomeSections } from '@/components/HomeSections/HomeSections';
import { useUser } from '@/store/user';
import { useSection } from '@/store/section';
import { useI18n } from '@/i18n';
import { api } from '@/api';
import { MarketCategories } from '@/components/MarketCategories/MarketCategories';
import { MarketHero } from '@/components/MarketHero/MarketHero';
import { MarketStoreCard } from '@/components/MarketStoreCard/MarketStoreCard';
import { MarketStoreSort } from '@/components/MarketStoreSort/MarketStoreSort';
import { sortStores, recommendedStoreId, marketOrigin } from '@/lib/marketSort';
import { useDeviceLocation } from '@/store/deviceLocation';
import { quickPosition as getCurrentPosition } from '@/lib/quickFix';
import { DishGridCard } from '@/components/DishGridCard';
import { MARKET_HOME_CATEGORIES, homeCatLabel } from '@/data/marketHomeCategories';
import '@/pages/Home/Home.css';
import './MarketProducts.css';   // ixçam mahsulot setkasi (.mpp-grid) — "Barçasi" sahifasi bilan bir xil dizayn
import './Market.css';

/*
 * ═══ LOKMA MARKET ═══
 *
 * Boş sahifaniñ dŏkonlarga moslañan varianti: restoran va taomlar
 * ŎRNIGA dŏkonlar va ularniñ mahsulotlari. Qolgan hamma narsa —
 * dŏkon sahifasi (/restaurant/:id), mahsulot oynasi, savat, buyurtma,
 * tŏlov — restoranlar bilan bir xil komponentlar orqali ishlaydi.
 *
 * Ma'lumot: /api/market/* (server faqat dŏkonlarni beradi). Bŏlim
 * yopiq bŏlsa (server .env ruxsati) — "mavjud emas" ekrani.
 */
const PAGE = 24;

function useMarketProducts({ discounted, category, catalogCategory, enabled }) {
  return useInfiniteQuery({
    queryKey: ['market', 'products', discounted ? 'disc' : 'reg', category, catalogCategory],
    queryFn: ({ pageParam, signal }) => api.getMarketProducts({
      discounted, category, catalogCategory, cursor: pageParam || undefined, limit: PAGE, signal,
    }),
    initialPageParam: null,
    getNextPageParam: (last) => (last?.hasMore ? last.nextCursor : undefined),
    enabled,
    staleTime: 60_000,
  });
}

const flat = (q) => (q.data?.pages || []).flatMap((p) => p?.items || []);

export function MarketPage() {
  const navigate = useNavigate();
  const { t, lang } = useI18n();
  const authStatus = useUser((s) => s.authStatus);
  const { data: features, isLoading: featLoading } = useFeatures(authStatus);
  const allowed = Boolean(features?.market);

  /*
   * MARKET RAÑI: sahifa oçiq turganda butun ilova brend rañlari
   * (savat tugmasi, faol menyu, narx urğusi, "+" tugmalar, oynalar)
   * yaşilga ŏtadi — :root[data-section="market"] (Market.css).
   * <html> ga qŏyiladi, şunda portal orqali çiqadigan oynalar ham
   * oladi. Sahifadan çiqilganda ŏziniñ oltin/tŏq sariq rañi qaytadi.
   */
  /*
   * Bŏlim — Market. Sahifadan çiqqanda (Qidiruv, Buyurtmalar, Profil,
   * savat...) ham Market'da qolinadi; Lokma Gŏga faqat boş sahifa
   * oçilganda qaytiladi (HomePage → setSection('gŏ)). store/section.js
   */
  const setSection = useSection((s) => s.setSection);
  useEffect(() => { setSection('market'); }, [setSection]);

  const [category, setCategory] = useState('all');
  const [modalDish, setModalDish] = useState(null);
  const { closedInfo, showClosed, hideClosed } = useClosedAlert();

  const { data: meta } = useMarketCategories();
  // Market kategoriyalari — admin paneldagi rŏyxat (server). Yuklañunça — zaxira; yuklañaç faqat server rŏyxati.
  const catItems = useMemo(() => (meta ? (meta.catalogCategories || []) : MARKET_HOME_CATEGORIES), [meta]);
  // Market bannerlari — admin "Bannerlar"da joylashuvni "Lokma Market" qiladi
  const { data: banners = [] } = useMarketBanners(allowed);
  const { data: stores = [], isLoading: storesLoading, isError: storesError, refetch } = useMarketStores(allowed);
  // `category` — katalog kaliti ('all' yoki 'çoy', 'konfetlar'...): Dŏkonlar, çegirmalar va mahsulotlar şu bŏyiça
  const discQ = useMarketProducts({ discounted: true, catalogCategory: category, enabled: allowed });
  // Mahsulotlar: 'Barçasi' → hammasi; kategoriya → faqat şu kalitdagilar
  const catQ = useMarketProducts({ catalogCategory: category === 'all' ? undefined : category, enabled: allowed });

  /*
   * Mahsuloti BOR kategoriya kalitlari (dŏkonlar `productCatalogCategories` beradi). Mahsuloti yŏq kategoriyalar qatorda xira
   * kŏrinadi. Server eski bŏlsa (maydon yŏq) — null: heç narsa xiralaşmaydi va dŏkonlar filtrlanmaydi.
   */
  const available = useMemo(() => {
    const lists = stores.map((s) => s.productCatalogCategories).filter(Array.isArray);
    return lists.length ? new Set(lists.flat()) : null;
  }, [stores]);

  // Kategoriya emojisi (rasmsiz mahsulot uçun slayderda)
  const catMap = useMemo(() => new Map((meta?.categories || []).map((c) => [c.value, c])), [meta]);

  /*
   * Saralaş: "Sizga yaqin" (standart) / reytiñ / tez yetkazish. Joylaşuv: yañi GPS nuqta → asosiy manzil.
   * Joylaşuv yŏq bŏlsa — heç narsa SŎRALMAYDI (asl tartib); faqat foydalanuvçi "Sizga yaqin" ni tanlasa GPS sŏraladi.
   */
  const [sortMode, setSortMode] = useState('near');
  const [locating, setLocating] = useState(false);
  const [sortNote, setSortNote] = useState('');
  const fix = useDeviceLocation((s) => s.fix);
  const user = useUser((s) => s.user);
  const origin = useMemo(() => marketOrigin({ fix, user }), [fix, user]);
  const chooseSort = useCallback(async (mode) => {
    setSortMode(mode); setSortNote('');
    if (mode !== 'near' || origin) return;
    setLocating(true);
    try {
      const p = await getCurrentPosition();
      if (p && Number.isFinite(p.lat)) useDeviceLocation.getState().set({ lat: p.lat, lng: p.lng, accuracy: p.accuracy, at: Date.now() });
      else setSortNote(t('storeSortNoLocation'));
    } catch { setSortNote(t('storeSortNoLocation')); }
    setLocating(false);
  }, [origin, t]);

  // Tanlañan kategoriya bŏyiça dŏkonlar; oçiqlari oldinda
  const shownStores = useMemo(() => {
    const list = category === 'all' ? stores : stores.filter((s) => !Array.isArray(s.productCatalogCategories) || s.productCatalogCategories.includes(category));
    return list;
  }, [stores, category]);
  const sortedStores = useMemo(() => sortStores(shownStores, sortMode, origin), [shownStores, sortMode, origin]);
  const recId = useMemo(() => recommendedStoreId(shownStores), [shownStores]);

  // Çegirmadagi mahsulotlar (slayder) — oçiq dŏkonlar oldinda, yopiqlari oxirida
  const discount = flat(discQ);
  const discParts = useOpenPartition(discount);
  const discShown = useMemo(() => [...discParts.open, ...discParts.closed], [discParts]);
  const closedIds = useMemo(() => new Set(discParts.closedIds), [discParts]);

  // Tanlañan kategoriya mahsulotlari — oçiq dŏkonlar oldinda
  const catParts = useOpenPartition(flat(catQ));
  const catProducts = useMemo(() => [...catParts.open, ...catParts.closed], [catParts]);
  /*
   * "Super narxlar": "Barçasi" da — çegirmadagilar birinçi, keyin BARÇA mahsulotlar.
   * Kategoriya tanlañanda esa faqat şu kategoriyaniñ çegirmalilari (kategoriyaning barça mahsulotlari tepada alohida çiqadi,
   * şuniñ uçun slayderda takrorlanmaydi).
   */
  const sumarItems = useMemo(() => {
    if (category !== 'all') return discShown;
    const seen = new Set(discShown.map((d) => String(d._id || d.id)));
    return [...discShown, ...catProducts.filter((d) => !seen.has(String(d._id || d.id)))];
  }, [discShown, catProducts, category]);

  const openModal = useCallback((d) => setModalDish(d), []);

  // Sarlavha: çapda kiçik savat + nom, ŏñda katta bezakli savat (avvalgi bannerdagi savat tepaga kŏçdi)
  const header = (
    <header className="market-header">
      <div className="market-header__title">
        <span>{t('lokmaMarket')}</span>
        <small>{t('marketSubtitle')}</small>
      </div>
      <img className="market-header__deco" src="/sections/market-basket-hero.webp" alt="" width="116" height="63" aria-hidden="true" />
    </header>
  );

  /*
   * HOOK TARTIBI: bu useCallback erta `return`dan OLDIN turişi SHART. Avval u `return`dan keyin edi — funksiyalar yuklañaç
   * (market ŏçiq / xato) hook'lar soni kamayib, React #300 "Nimadir notŏğri ketdi" çiqardi (sovuq oçilişda).
   */
  const openAll = useCallback(() => navigate('/market/products'), [navigate]);
  // Market mijozga mavjud bŏlmasa, "oxirgi bŏlim" xotirasi har oçilganda bŏş sahifaga olib kelmasin
  const unavailable = !featLoading && !allowed;
  useEffect(() => { if (unavailable) forgetHome('market'); }, [unavailable]);

  if (!featLoading && !allowed) {
    return (
      <div className="app-shell market">
        {header}
        <div className="market-empty">
          <div className="market-empty__art">🧺</div>
          <p>{t('marketUnavailable')}</p>
          <button type="button" className="market-empty__btn" onClick={() => navigate('/')}>{t('goHome')}</button>
        </div>
        <BottomNav />
      </div>
    );
  }

  const nothing = !storesLoading && !storesError && stores.length === 0;
  // "Barçasi" — barça mahsulotlar alohida sahifada (openAll — yuqorida, hook tartibi uçun)

  return (
    <div className="app-shell market">
      {header}

      {/*
        Banner: admin qŏşgan Market bannerlari (bosh sahifa bannerlari bilan bir xil
        karusel). Hali qŏşilmagan bŏlsa — ŏrnatilgan bezakli banner.
      */}
      <div className="market-sheet">
        {banners.length > 0 ? (
          <div className="market-banner">
            <BannerSlider banners={banners} onAdClick={() => {}} />
          </div>
        ) : (
          <MarketHero />
        )}
      </div>


      {/* Lokma Go va Lokma Tŏyxonalari — banner ostida */}
      <HomeSections current="market" wedding={Boolean(features?.wedding)} />

      {/* Kategoriyalar — yumaloq rasmlar (data/marketHomeCategories.js) */}
      {/*
        Server hali yañilanmagan bŏlsa (dŏkonlarda productCatalogCategories yŏq) qator KŎRSATILMAYDI: aks holda kategoriya
        bosilganda eski server `catalogCategory` ni tuşunmay, hamma mahsulotni kŏrsatardi. Server yañilañaç ŏzi paydo bŏladi.
      */}
      {catItems.length > 0 && (
        <MarketCategories items={catItems} value={category} onChange={setCategory} available={available} lang={lang}
          allLabel={t('all')} moreLabel={t('marketOtherCats')} sheetTitle={t('marketAllCats')} closeLabel={t('close')} ariaLabel={t('marketCategories')} />
      )}

      {nothing ? (
        <div className="market-empty">
          <div className="market-empty__art">🧺</div>
          <p>{t('noProducts')}</p>
        </div>
      ) : (
        <>
          {/* Tanlañan kategoriya: 2 qatorli slayder — mahsulotlar BARÇA dŏkonlardan, "Super narxlar" TEPASIDA */}
          {category !== 'all' && (() => {
            const cat = catItems.find((c) => c.key === category);
            return (
              <div data-testid="market-catprods">
                <MarketCatSlider
                  key={category}
                  category={category}
                  title={homeCatLabel(cat, lang)}
                  description={cat?.description}
                  imageUrl={cat?.cardUrl}
                  items={catProducts}
                  closedIds={catParts.closedIds}
                  lang={lang}
                  loading={catQ.isLoading}
                  error={catQ.isError}
                  onRetry={() => catQ.refetch()}
                  hasNext={Boolean(catQ.hasNextPage)}
                  fetchingNext={catQ.isFetchingNextPage}
                  onNeedMore={() => { if (catQ.hasNextPage && !catQ.isFetchingNextPage) catQ.fetchNextPage(); }}
                  onOpen={openModal}
                  onViewAll={() => navigate(`/market/products?category=${encodeURIComponent(category)}`)}
                  viewAllLabel={t('marketViewAll')}
                  emptyText={t('marketCategoryEmpty')}
                  emptyEmoji={cat?.emoji || '🛒'}
                  retryLabel={t('retry')}
                />
              </div>
            );
          })()}

          {/* Çegirmadagi mahsulotlar — ŏzi harakatlanuvçi slayder (Dŏkonlar tepasida). Kategoriya tanlañanda — ŏşa kategoriyanikilar */}
          <DiscountSlider
            title={t('marketDiscounts')}
            items={sumarItems}
            onAll={openAll}
            allLabel={t('all')}
            loading={discQ.isLoading}
            closedIds={closedIds}
            onOpen={openModal}
            emojiOf={(d) => catMap.get(d.marketCategory)?.emoji}
          />

          {/* Dŏkonlar: sarlavha + "Sizga yaqin dŏkonlar" (maketdagidek), sŏng bŏlimlar orasida ŏtiş kartalari */}
          <div className="market-stores-head">
            <h2>{t('stores')}</h2>
            <MarketStoreSort mode={sortMode} onChange={chooseSort} locating={locating} />
          </div>
          {sortNote && <div className="msort__note" role="status">{sortNote}</div>}
          <div className="home-restaurants market-stores">
            {storesLoading ? (
              Array.from({ length: 3 }).map((_, i) => <RestaurantCardSkeleton key={i} />)
            ) : storesError ? (
              <div className="home-error">
                <div className="home-error__title">{t('dataLoadFailed')}</div>
                <button type="button" onClick={() => refetch()} className="home-error__btn">{t('retry')}</button>
              </div>
            ) : sortedStores.length > 0 ? (
              sortedStores.map(({ store: st, distanceKm }) => (
                <MarketStoreCard key={st._id || st.id} restaurant={st} distanceKm={distanceKm} recommended={String(st._id || st.id) === recId} />
              ))
            ) : (
              <div className="home-empty">{t('empty')}</div>
            )}
          </div>

        </>
      )}

      <div style={{ flex: 1, minHeight: 16 }} />
      <CartBar />
      <BottomNav />

      {modalDish && (
        <DishModal dish={modalDish} onClose={() => setModalDish(null)} onClosedAlert={showClosed} />
      )}
      <ClosedAlert info={closedInfo} onClose={hideClosed} />
    </div>
  );
}
