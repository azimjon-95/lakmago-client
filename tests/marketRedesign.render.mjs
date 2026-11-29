/* Market qayta dizayni: banner, dŏkon kartasi, saralaş tugmasi, savat paneli varianti, sahifa tartibi (Vite SSR). npm run test:market-redesign */
import { createServer } from 'vite';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { readFileSync, statSync } from 'node:fs';

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } });
let failed = 0;
const check = (name, cond, extra = '') => { console.log((cond ? '  ✓ ' : '  ✗ FAIL: ') + name + (cond ? '' : ` ${extra}`)); if (!cond) failed += 1; };
try {
  const h = React.createElement;
  // Vite SSR taşqi paketlarni Node importi bilan yuklaydi — kontekst bir xil nusxadan bŏlişi uçun şu yŏl bilan
  const { MemoryRouter } = await import('react-router-dom');
  const { QueryClient, QueryClientProvider } = await import('@tanstack/react-query');
  const { I18nProvider } = await server.ssrLoadModule('/src/i18n/index.jsx');
  const { MarketHero } = await server.ssrLoadModule('/src/components/MarketHero/MarketHero.jsx');
  const { MarketStoreCard } = await server.ssrLoadModule('/src/components/MarketStoreCard/MarketStoreCard.jsx');
  const { MarketStoreSort } = await server.ssrLoadModule('/src/components/MarketStoreSort/MarketStoreSort.jsx');
  const wrap = (el) => renderToString(h(QueryClientProvider, { client: new QueryClient() }, h(MemoryRouter, null, h(I18nProvider, null, el)))).replace(/<!-- -->/g, '');

  let html = wrap(h(MarketHero));
  check('banner: belgi, ikki qatorli sarlavha (sariq urğu), 3 afzallik', html.includes('LOKMA MARKET') && html.includes('Dŏkondan uyiñizgaça —') && html.includes('mhero__accent') && html.includes('tez va qulay!') && ['Tez yetkazib beriş', 'Aksiyalar va çegirmalar', 'Işonçli dŏkonlar'].every((x) => html.includes(x)));
  check('banner: fon va kuryer rasmlari mavjud va yeñil', html.includes('/sections/market-courier.webp') && statSync('public/sections/market-courier.webp').size < 70 * 1024 && statSync('public/sections/market-hero-bg.webp').size < 40 * 1024);
  const css = readFileSync('src/components/MarketHero/MarketHero.css', 'utf8');
  check('banner: kuryer ŏñdan çapga yumşoq yurib kiradi, yozuvlar yumşoq paydo bŏladi; harakat kamaytirilsa animatsiyasiz', css.includes('@keyframes mhero-ride-in') && css.includes('@keyframes mhero-in') && css.includes('prefers-reduced-motion'));

  const r = { _id: 's1', name: 'ANOR MARKET', cuisine: 'Oziq-ovqat', isOpen: true, openTime: '00:00', closeTime: '23:59', deliveryMin: 25, deliveryMax: 40, deliveryFee: 0 };
  html = wrap(h(MarketStoreCard, { restaurant: r, recommended: true, distanceKm: 1.24 }));
  check('dŏkon kartasi: nom, tur · masofa, «Tavsiya etamiz», 25–40 daq, Oçiq', html.includes('ANOR MARKET') && html.includes('Oziq-ovqat · 1,2 km') && html.includes('Tavsiya etamiz') && html.includes('25–40') && html.includes('mchip--open'));
  html = wrap(h(MarketStoreCard, { restaurant: { ...r, isOpen: false }, distanceKm: 0.31 }));
  check('yopiq dŏkon: «Yopiq», belgi yŏq; 300 m', html.includes('mchip--closed') && !html.includes('Tavsiya etamiz') && html.includes('300 m'));
  html = wrap(h(MarketStoreSort, { mode: 'near', onChange() {} }));
  check('saralaş tugmasi: «Sizga yaqin dŏkonlar»', html.includes('Sizga yaqin dŏkonlar') && html.includes('aria-haspopup="dialog"'));

  const cart = readFileSync('src/components/CartBar.jsx', 'utf8');
  check("savat paneli: bitta dizayn barça bŏlimlarda (variant yŏq), içki tuzilma: belgi+son, ajratgiç, summa, strelka", cart.includes('export function CartBar()') && !cart.includes("variant === 'market'") && cart.includes('cart-bar__badge') && cart.includes('cart-bar__div') && cart.includes('className="cart-bar"'));
  const cbCss = readFileSync('src/components/cards/CartBar.css', 'utf8');
  check("savat paneli rañi bŏlimga qarab: Market yaşil #148A43, Go — brend (tŏq sariq); balandlik --cart-h (50 px, scroll'da 40 px)", cbCss.includes(':root[data-section=\'market\'] .cart-bar-wrap') && cbCss.includes('#148A43') && /\.cart-bar \{[^}]*height: var\(--cart-h, 50px\)/.test(cbCss) && !cbCss.includes('cart-bar--market'));
  // /market/products ("Barçasi"): mahsulot oynasi FAQAT tanlañan mahsulot bŏlganda çiziladi (dish=null bŏlsa 'n.id' xatosi)
  const prodPage = readFileSync('src/pages/Market/MarketProductsPage.jsx', 'utf8');
  check("MarketProductsPage: DishModal faqat modalDish bor bŏlganda; yopiq dŏkon ogohlantirişi ulañan", /\{modalDish && \(\s*<DishModal dish=\{modalDish\}/.test(prodPage) && !prodPage.includes('onClosedAlert={() => {}}') && prodPage.includes('<ClosedAlert'));
  // "Barçasi" sahifasi: scroll bŏyiça avtomatik yuklaş (IntersectionObserver qayta quriladi), pastda skeleton, takrorsiz, xatoda qayta uriniş
  check("MarketProductsPage: IntersectionObserver + sahifa yuklañaç qayta ulanadi (deps: items.length); oldindan yuklaş", prodPage.includes('new IntersectionObserver') && /useNearEnd\(\{[^}]*deps: \[items\.length\]/.test(prodPage) && prodPage.includes("rootMargin: PRELOAD_MARGIN"));
  check("MarketProductsPage: keyiñi sahifa yuklañanda pastda skeleton; dastlab skeleton; mahsulotlar takrorlanmaydi", prodPage.includes('isFetchingNextPage && Array.from({ length: MORE_SKELETON })') && prodPage.includes('SKELETON_COUNT') && prodPage.includes('seen.has(id)'));
  check("MarketProductsPage: xatoda qayta uriniş (isFetchNextPageError), IntersectionObserver yŏq brauzerda tugma; Home.css import", prodPage.includes('isFetchNextPageError') && prodPage.includes("typeof IntersectionObserver === 'undefined'") && prodPage.includes("import '@/pages/Home/Home.css'"));
  const gridCard = readFileSync('src/components/DishGridCard.jsx', 'utf8');
  check("DishGridCard: photoHeight standart 104 (boshqa sahifalar ŏzgarmaydi); sahifada 88 + contain", gridCard.includes('photoHeight = 104') && gridCard.includes("photoFit = 'cover'") && prodPage.includes('photoHeight={88} photoFit="contain"'));
  const mppCss = readFileSync('src/pages/Market/MarketProducts.css', 'utf8');
  check("MarketProducts.css: yopişqoq sarlavha va 2 ustun setka; skeleton umumiy ProductCardSkeleton.css da", /\.mpp-head \{[^}]*position: sticky/.test(mppCss) && mppCss.includes('repeat(2, minmax(0, 1fr))') && readFileSync('src/components/Skeleton/ProductCardSkeleton.css', 'utf8').includes('.pcskel'));
  const tr = readFileSync('src/i18n/translations.js', 'utf8');
  check("marketAllShown — uz/uzc/ru", (tr.match(/marketAllShown:/g) || []).length === 3);
  const mpage = readFileSync('src/pages/Market/MarketPage.jsx', 'utf8');
  // Tanlañan kategoriya: mahsulotlar BARÇA dŏkonlardan, "Super narxlar" TEPASIDA; slayderda faqat şu kategoriyaniñ çegirmalilari
  check("MarketPage: market-catprods bŏlimi DiscountSlider'dan OLDIN (kategoriya mahsulotlari tepada)", mpage.indexOf('data-testid="market-catprods"') > 0 && mpage.indexOf('data-testid="market-catprods"') < mpage.indexOf('<DiscountSlider'));
  check("MarketPage: kategoriya tanlañanda Super narxlar faqat çegirmalilar (takrorlanmaydi); 'Barçasi'da çegirma + barça mahsulotlar", mpage.includes("if (category !== 'all') return discShown;"));
  check("MarketPage: tanlañan kategoriya — MarketCatSlider (kalit bŏyiça qayta ŏrnatiladi, keyiñi sahifa onNeedMore bilan, 'Barçasini kŏriş' → /market/products?category=)", mpage.includes('<MarketCatSlider') && mpage.includes('key={category}') && mpage.includes('onNeedMore=') && mpage.includes('/market/products?category=') && mpage.includes("t('marketViewAll')"));
  const slider = readFileSync('src/components/MarketCatSlider/MarketCatSlider.jsx', 'utf8');
  const sliderCss = readFileSync('src/components/MarketCatSlider/MarketCatSlider.css', 'utf8');
  check("MarketCatSlider: 2 qator × gorizontal ustunlar, ‹ nuqtalar ›, oxirida avtomatik yuklash, skeleton ustunlar, sevimli (yurakcha), chegirma belgisi", /grid-template-rows: repeat\(2, auto\)/.test(sliderCss) && sliderCss.includes('grid-auto-flow: column') && slider.includes('mcs__arrow') && slider.includes('mcs__dots') && slider.includes('NEAR_END_PAGES') && slider.includes('fetchingNext && Array.from') && slider.includes("toggleFavorite('dish'") && slider.includes('discountPercent(dish)'));
  // Sarlavha: uzun nomlar siğadi, son kesilmaydi, tugma joy yetmasa pastga ŏtadi; nom bloki -webkit-box EMAS (ichidagi son alohida qatorga tuşardi)
  const cssNoComments = sliderCss.replace(/\/\*[\s\S]*?\*\//g, '');
  const titleBlock = (/\.mcs__title \{[^}]*\}/.exec(cssNoComments) || [''])[0];
  check("MarketCatSlider sarlavhasi: flex-wrap (tugma siğmasa pastga), nom 18 px, nom bloki -webkit-box emas, 3.5em gaça kŏrinadi (son kesilmaydi)", /\.mcs__head \{[^}]*flex-wrap: wrap/.test(cssNoComments) && titleBlock.includes('font-size: 18px') && !titleBlock.includes('-webkit-box') && titleBlock.includes('max-height: 3.5em') && /\.mcs__main \{[^}]*flex: 1 1 178px/.test(cssNoComments));
  // Narx nişoni: "sŏm" siğmasa pastki qatorga tuşib yaşiriladi (yarim kesilmaydi)
  const priceBlock = (/\.mcs-card__price \{[^}]*\}/.exec(cssNoComments) || [''])[0];
  check("MarketCatSlider narx nişoni: flex-wrap + qat'iy balandlik + overflow hidden — 'sŏm' siğmasa toza yaşiriladi", priceBlock.includes('flex-wrap: wrap') && priceBlock.includes('height: 20px') && priceBlock.includes('overflow: hidden') && slider.includes("<b>{priceText}</b><small>sŏm</small>"));
  check("MarketCatSlider: karta bosilsa modal (onOpen), yurakça va + bosilganda tŏxtatiladi (stopPropagation); 3+ ustun kŏrinadi (3.25)", slider.includes('e.stopPropagation(); onToggleFav') && slider.includes('onOpen(dish)') && sliderCss.includes('(100% - 24px) / 3.25'));
  const prodPage2 = readFileSync('src/pages/Market/MarketProductsPage.jsx', 'utf8');
  check("MarketProductsPage: ?category= bilan oçilsa sarlavha — kategoriya nomi", prodPage2.includes('catTitle || t(\'all\')') && prodPage2.includes("params.get('category')"));
  check("marketViewAll — uz/uzc/ru", (readFileSync('src/i18n/translations.js', 'utf8').match(/marketViewAll:/g) || []).length === 3);
  const qhooks = readFileSync('src/hooks/queries.js', 'utf8');
  check("Market kategoriyalari keşi ≤ 60 soniya (admin faol/nofaol tez kŏrinadi)", /queryKey: \['market', 'categories'\][\s\S]{0,300}staleTime: 60_000/.test(qhooks));
  // "Rasm yŏq": rasm bŏlmasa yoki yuklanmasa aniq belgi (bŏsh joy emas); DishPhoto va slayder kartalari şuni işlatadi
  const npl = readFileSync('src/components/ProductImage/NoImage.jsx', 'utf8');
  check("NoImage: 'Rasm yŏq' belgisi (aria-label, data-testid), kamera ikonkasi", npl.includes("Rasm yŏq") && npl.includes('data-testid="no-image"') && npl.includes('name="camera"'));
  const pimg = readFileSync('src/components/ProductImage/ProductImg.jsx', 'utf8');
  check("ProductImg: yuklanmasa (onError) yoki manzil bŏş bŏlsa NoImage", pimg.includes('onError={() => setFailed(true)}') && pimg.includes('if (!src || failed) return <NoImage'));
  const dph = readFileSync('src/components/DishPhoto.jsx', 'utf8');
  check("DishPhoto: haqiqiy rasm ProductImg orqali, rasm yŏq bŏlsa NoImage (eski tint-ikonka olib taşlañan)", dph.includes('<ProductImg') === false || dph.includes('ImgOrNoImage') && dph.includes('<NoImage compact') && !/return \(\s*<div style=\{\{ \.\.\.sz, borderRadius: radius, background: dish\.tint, display: 'flex'/.test(dph.split('eski kŏriniş')[0]));
  const mcs = readFileSync('src/components/MarketCatSlider/MarketCatSlider.jsx', 'utf8');
  check("MarketCatSlider kartasi: rasm ProductImg orqali (tŏğridan-tŏğri <img> yŏq)", mcs.includes('<ProductImg src=') && !mcs.includes("? <img src={optimizeCloudinary(real, 240, 'contain')}"));
  // server vaqti kelmasa/yaroqsiz bŏlsa client soatiga tayanadi (NaN → yaroqsiz sana → Intl yiqiladi)
  const openSt = readFileSync('src/hooks/useOpenStatus.js', 'utf8');
  check("useOpenStatus: serverOffset yaroqsiz (NaN) bŏlsa 0", openSt.includes('Number.isFinite(offset) ? offset : 0'));
  const page = readFileSync('src/pages/Market/MarketPage.jsx', 'utf8');
  const order = ['<MarketHero />', '<HomeSections', '<MarketCategories', '<DiscountSlider', 'market-stores-head', '<MarketStoreCard', '<CartBar />'].map((x) => page.indexOf(x));
  check('sahifa tartibi: banner → Lokma kartalari → kategoriyalar → çegirmalar → dŏkonlar → savat', order.every((i, n) => i > 0 && (n === 0 || i > order[n - 1])), JSON.stringify(order));
  check('sarlavhada çap tomondagi kiçik savat YŎQ, faqat ŏñdagi bezakli savat (yuborilgan rasm, 116 px)', !page.includes('market-header__logo') && (page.match(/market-basket-hero\.webp/g) || []).length === 1 && page.includes('width="116" height="63"') && statSync('public/sections/market-basket-hero.webp').size < 40 * 1024);
  // Skrolda yaşil "çaqnaş" bŏlmasin: WebView orqa foni har doim sahifa foni (oq), sarlavha esa bŏlim rañida
  const tgSrc = readFileSync('src/lib/telegram.js', 'utf8');
  check("Telegram: setBackgroundColor — har doim PAGE_BACKGROUND (oq), bŏlim rañi emas; setHeaderColor — bŏlim rañi", tgSrc.includes("export const PAGE_BACKGROUND = '#FFFFFF'") && tgSrc.includes('tg.setBackgroundColor?.(PAGE_BACKGROUND)') && !tgSrc.includes('tg.setBackgroundColor?.(color)') && tgSrc.includes('tg.setHeaderColor?.(color)'));
  const surf = /market:\s*'(#[0-9a-fA-F]{6})'/.exec(readFileSync('src/lib/telegram.js', 'utf8').split('SECTION_SURFACE =')[1])?.[1];
  const mcss = readFileSync('src/pages/Market/Market.css', 'utf8');
  const hdr = /\.market-header\s*\{[^}]*?background:\s*(#[0-9a-fA-F]{6})/s.exec(mcss)?.[1];
  const mc = readFileSync('src/pages/Market/Market.css', 'utf8');
  const px = (re) => Number((re.exec(mc) || [])[1]);
  check("Dŏkonlar qatori ixçam: tepa oraliq ≤ 10 px, sarlavha ≤ 18 px, bŏlim kartalari balandligi ≤ 92 px (bŏsh joy kam)", px(/\.market-stores-head\s*\{[^}]*padding:\s*(\d+)px/) <= 10 && px(/\.market-stores-head h2\s*\{[^}]*font-size:\s*(\d+)px/) <= 18 && Number((/\.home-section-tile\s*\{[^}]*?min-height:\s*(\d+)px/.exec(readFileSync('src/components/HomeSections/HomeSections.css', 'utf8')) || [])[1]) <= 92);
  check("savat tepadan pastroqda joylaşgan (top: 8px) va oq varaq pastki qismini yopadi", /\.market-header__deco\s*\{[^}]*top:\s*8px/.test(mc));
  check('Telegram sarlavhasi va sahifa sarlavhasi rañi AYNAN bir xil (maket: #016029), gradient yŏq', Boolean(surf) && surf.toLowerCase() === '#016029' && hdr?.toLowerCase() === surf.toLowerCase() && !/\.market-header\s*\{[^}]*gradient/s.test(mcss), `${surf} / ${hdr}`);
  check("kuryer ŎÑDAN çapga yuradi: boşlaniş ŏñ taşqarida (translateX(130%)), tezlik çiziqlari orqasida", css.includes('transform: translateX(130%)') && css.includes('0% { transform: translateX(130%)') && !css.includes('translateX(-120%)'));
  check('sarlavhada katta bezakli savat (avvalgi bannerdagi)', page.includes('market-header__deco') && page.includes('/sections/market-basket-hero.webp'));
  check('joylaşuv faqat «Sizga yaqin» tanlañanda sŏraladi (ochilishda emas)', page.includes("if (mode !== 'near' || origin) return;") && !/useEffect\([^)]*getCurrentPosition/.test(page));
  const { translations: T } = await server.ssrLoadModule('/src/i18n/translations.js');
  const n = [T.uz, T.uzc, T.ru].map((o) => Object.keys(o).length);
  check(`tarjimalar uch tilda teng (${n.join('/')})`, n[0] === n[1] && n[1] === n[2] && ['marketHeroTop', 'marketFeatFast', 'storeSortNear', 'marketRecommended', 'marketOtherCats'].every((k) => T.uz[k] && T.uzc[k] && T.ru[k]));
} finally { await server.close(); }
if (failed) { console.log(`\n${failed} ta xato`); process.exit(1); }
console.log('\nHammasi ŏtdi');
