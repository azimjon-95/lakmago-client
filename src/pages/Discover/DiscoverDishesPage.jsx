import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Icon } from '@/components/Icon';
import { DishGridCard } from '@/components/DishGridCard';
import { DishModal } from '@/components/DishModal';
import { BottomNav } from '@/components/BottomNav';
import { CartBar } from '@/components/CartBar';
import { ClosedAlert } from '@/components/ClosedAlert';
import { useT } from '@/i18n';
import { HOME_CATEGORIES, isKnownCategory, dishMatchesCategory } from '@/data/categories';
import { useOpenPartition, useClosedAlert } from '@/hooks/useOpenStatus';
import { isDiscountedDish } from '@/lib/discount';
import { api } from '@/api';
import './Discover.css';

/*
 * ═══════════════════════════════════════════════════════════
 * "BARÇASI" SAHIFASI — Super Çegirmalar / Tavsiya qilamiz
 * ═══════════════════════════════════════════════════════════
 *
 * Boş sahifadagi ikkita qator (Super Çegirmalar, Tavsiya
 * qilamiz) 20 taom bilan çeklañan — aralaştirib, restoran
 * bŏyiça tekis taqsimlab kŏrsatiladi. Mijoz "Barçasi"
 * bossa, bu yerda çeklovsiz TŎLIQ rŏyxat ochiladi.
 *
 * Marşrut: /discover/:type — type = 'discount' | 'recommended'
 *
 * KATEGORIYA FILTRI SERVERDA qŏllanadi (/dishes/all?category=),
 * client tomonda faqat himoya sifatida qayta tekshiriladi. "Yana
 * kŏrsatiş" istalgan kategoriyada ham tŏğri işlaydi —
 * server har doim TANLAÑAN kategoriyaga mos keyiñi sahifani
 * qaytaradi.
 *
 * ÇEGIRMA QOIDASI: oldPrice > price (src/lib/discount.js) — server
 * ham aynan şu şartni ishlatadi. «Tavsiya qilamiz» da çegirmali
 * taom çiqmaydi, «Super Çegirmalar» da faqat ular chiqadi.
 *
 * Kategoriya URL'da (?category=) — boş sahifadan tanlañan
 * kategoriya bilan ochiladi. Yopiq restoran taomlari «Hozir yopiq»
 * belgisi bilan kŏrinadi, buyurtmaga urinilsa ClosedAlert chiqadi.
 *
 * Barça klasslar `discover-` prefiksi bilan (Discover.css).
 */

const PAGE_SIZE = 24;

export function DiscoverDishesPage() {
  const { type } = useParams(); // 'discount' | 'recommended'
  const navigate = useNavigate();
  const t = useT();

  const isDiscount = type === 'discount';
  const title = isDiscount ? t('discountedDishes') : t('recommended');

  /*
   * Kategoriya URL'da saqlanadi (?category=oş):
   *   • boş sahifada tanlañan kategoriya bilan tŏğridan-tŏğri
   *     oçiladi («Barçasi» şu parametr bilan keladi);
   *   • taom modalidan/savatdan orqaga qaytilganda tanlov saqlanadi.
   * Noma'lum qiymat kelsa — «Hammasi».
   */
  const [searchParams, setSearchParams] = useSearchParams();
  const rawCategory = searchParams.get('category');
  const category = rawCategory && isKnownCategory(rawCategory) ? rawCategory : 'all';
  const setCategory = useCallback((next) => {
    setSearchParams(
      next && next !== 'all' ? { category: next } : {},
      { replace: true },
    );
  }, [setSearchParams]);

  const [modalDish, setModalDish] = useState(null);
  const { closedInfo, showClosed, hideClosed } = useClosedAlert();

  const [items, setItems] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);
  // «Yana kŏrsatiş» xato bersa avto-yuklash tŏxtaydi (cheksiz sikl bŏlmasin)
  const [moreFailed, setMoreFailed] = useState(false);

  /*
   * ═══ SŎROVLAR BOŞQARUVI ═══
   *
   * Har yañi rŏyxat (tur/kategoriya ŏzgarişi) ŏz «avlodi»
   * (generation) va AbortController'iga ega:
   *   • kategoriya tez-tez almaştirilsa eski sŏrov BEKOR qilinadi,
   *     keçikkan javob ekraña notŏğri natija çiqarmaydi;
   *   • eski «Yana kŏrsatiş» javobi keçiksa ham tugma
   *     «Yuklanmoqda» holatida qotib qolmaydi (avval şunday edi);
   *   • sahifadan çiqilganda oçiq sŏrovlar bekor qilinadi.
   */
  const genRef = useRef(0);
  const abortRef = useRef(null);
  const loadingMoreRef = useRef(false);

  const startGeneration = useCallback(() => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    genRef.current += 1;
    loadingMoreRef.current = false;
    return { gen: genRef.current, signal: controller.signal };
  }, []);

  useEffect(() => () => abortRef.current?.abort(), []);

  const loadFirstPage = useCallback(() => {
    const { gen, signal } = startGeneration();
    setItems([]);
    setCursor(null);
    setHasMore(true);
    setLoadingMore(false);
    setMoreFailed(false);
    setLoading(true);
    setError(false);
    api.getDishesFeed({ discounted: isDiscount, category, limit: PAGE_SIZE, signal })
      .then((res) => {
        if (gen !== genRef.current) return;
        setItems(Array.isArray(res?.items) ? res.items : []);
        setCursor(res?.nextCursor || null);
        setHasMore(Boolean(res?.hasMore && res?.nextCursor));
      })
      .catch((e) => {
        if (gen !== genRef.current || e?.name === 'AbortError') return;
        setError(true);
      })
      .finally(() => { if (gen === genRef.current) setLoading(false); });
  }, [isDiscount, category, startGeneration]);

  // Tur yoki kategoriya ŏzgarganda rŏyxat noldan yuklanadi
  useEffect(() => { loadFirstPage(); }, [loadFirstPage]);

  const loadMore = useCallback(() => {
    if (!cursor || loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    const gen = genRef.current;
    const signal = abortRef.current?.signal;
    setMoreFailed(false);
    setLoadingMore(true);
    api.getDishesFeed({ discounted: isDiscount, category, limit: PAGE_SIZE, cursor, signal })
      .then((res) => {
        if (gen !== genRef.current) return;
        const next = Array.isArray(res?.items) ? res.items : [];
        // Takror taom ikki marta çiqmasin (eski server cursor'i bilan ham)
        setItems((prev) => {
          const seen = new Set(prev.map((d) => String(d.id || d._id)));
          return prev.concat(next.filter((d) => !seen.has(String(d.id || d._id))));
        });
        setCursor(res?.nextCursor || null);
        setHasMore(Boolean(res?.hasMore && res?.nextCursor));
      })
      .catch((e) => {
        // Tugma qayta bosilişi mumkin; avto-yuklash esa tŏxtaydi
        if (gen === genRef.current && e?.name !== 'AbortError') setMoreFailed(true);
      })
      .finally(() => {
        if (gen !== genRef.current) return;
        loadingMoreRef.current = false;
        setLoadingMore(false);
      });
  }, [cursor, isDiscount, category]);

  // Orqaga — tarix bŏlmasa (havola orqali tŏğridan-tŏğri
  // oçilgan) boş sahifaga, aks holda ilovadan çiqib ketardi
  const goBack = useCallback(() => {
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1);
    else navigate('/', { replace: true });
  }, [navigate]);

  // Tanlañan chip kŏrinadigan joyga suriladi (bosh sahifadan
  // rŏyxat oxiridagi kategoriya bilan keliñanda ham kŏrinsin)
  const chipsRef = useRef(null);
  useEffect(() => {
    const box = chipsRef.current;
    if (!box) return;
    const el = box.querySelector(category === 'all' ? '[data-cat="all"]' : `[data-cat="${category}"]`);
    if (!el) return;
    const left = el.offsetLeft - (box.clientWidth - el.clientWidth) / 2;
    box.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
  }, [category]);

  const openModal = useCallback((d) => setModalDish(d), []);
  const closeModal = useCallback(() => setModalDish(null), []);

  /*
   * Himoya filtri — server allaqaçon filtrlaydi, bu faqat
   * kafolat: çegirma YAGONA qoida bŏyiça (oldPrice > price,
   * kartadagi «−N%» bilan bir xil).
   *   • «Super Çegirmalar» — faqat çegirmalilar;
   *   • «Tavsiya qilamiz» — çegirmalilar UMUMAN chiqmaydi.
   */
  const visibleItems = useMemo(
    () => items.filter((d) =>
      (isDiscount ? isDiscountedDish(d) : !isDiscountedDish(d))
      && dishMatchesCategory(d, category)),
    [items, isDiscount, category],
  );

  // Yopiq restoran taomlari kŏrinadi, lekin «Hozir yopiq» belgisi bilan
  const { closedIds } = useOpenPartition(visibleItems);

  // Sahifadagi hamma taom himoya filtridan ŏtmasa (masalan server
  // hali yañilanmagan) — bŏş ekran ŏrniga keyiñi sahifa
  // avtomatik sŏraladi
  useEffect(() => {
    if (!loading && !error && !loadingMore && !moreFailed && hasMore
      && items.length > 0 && visibleItems.length === 0) {
      loadMore();
    }
  }, [loading, error, loadingMore, moreFailed, hasMore, items.length, visibleItems.length, loadMore]);

  return (
    <div className="app-shell discover">
      <header className="discover-header">
        <button type="button" onClick={goBack} className="discover-header__back" aria-label={t('back')}>
          <Icon name="arrowLeft" size={20} color="var(--ink)" />
        </button>
        <h1 className="discover-header__title">{title}</h1>
        {/* Ŏñ tomon bŏş — sarlavha markazda muvozanatli tursin */}
        <span className="discover-header__spacer" aria-hidden="true" />
      </header>

      <div ref={chipsRef} className="discover-cats no-scrollbar">
        <button
          type="button"
          data-cat="all"
          onClick={() => setCategory('all')}
          className={`discover-cat${category === 'all' ? ' is-active' : ''}`}
        >
          {t('allCategoriesLabel')}
        </button>
        {HOME_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            data-cat={c.id}
            onClick={() => setCategory(c.id)}
            className={`discover-cat${category === c.id ? ' is-active' : ''}`}
          >
            {c.key ? t(c.key) : c.label}
          </button>
        ))}
      </div>

      {/*
        Kontent `flex: 1` — ma'lumot kam yoki umuman yŏq bŏlsa ham
        pastki menyu ekran tagida qoladi (avval bŏş holatda menyu
        kontent ortidan yuqoriga kŏtarilib qolardi).
      */}
      <main className="discover-main">
        {loading && (
          <div className="discover-grid">
            {Array.from({ length: 8 }).map((_, i) => <div key={i} className="discover-sk" />)}
          </div>
        )}

        {!loading && error && (
          <div className="discover-empty">
            <div className="discover-empty__icon">📡</div>
            <p>{t('dataLoadFailed')}</p>
            <button type="button" onClick={loadFirstPage} className="discover-retry">{t('retry')}</button>
          </div>
        )}

        {!loading && !error && visibleItems.length === 0 && !hasMore && (
          <div className="discover-empty">
            <div className="discover-empty__icon">🍽️</div>
            <p>{t('noDishesFound')}</p>
          </div>
        )}

        {!loading && !error && (visibleItems.length > 0 || hasMore) && (
          <>
            {visibleItems.length > 0 && (
              <div className="discover-grid">
                {visibleItems.map((d) => (
                  <DishGridCard
                    key={d.id || d._id}
                    dish={d}
                    onClick={openModal}
                    closed={closedIds.has(String(d.id || d._id))}
                  />
                ))}
              </div>
            )}

            {/*
              Server kategoriya bŏyiça ham filtrlaydi, şuniñ
              uçun tugma har qanday tanlañan kategoriyada ham
              tŏğri işlaydi — keyiñi sahifa doim joriy
              kategoriyaga mos taomlarni qaytaradi.
            */}
            {hasMore && (
              <button type="button" onClick={loadMore} disabled={loadingMore} className="discover-more">
                {loadingMore ? t('loading') : t('showMore')}
              </button>
            )}
          </>
        )}
      </main>

      <CartBar />
      <BottomNav />

      {modalDish && (
        <DishModal dish={modalDish} onClose={closeModal} onClosedAlert={showClosed} />
      )}
      <ClosedAlert info={closedInfo} onClose={hideClosed} />
    </div>
  );
}
