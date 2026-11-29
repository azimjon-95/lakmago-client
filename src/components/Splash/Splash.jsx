import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/api';
import { dishFeedQuery } from '@/hooks/queries';
import './Splash.css';

/*
 * ═══════════════════════════════════════════════════════════
 * SPLASH — OÇILIŞ EKRANI
 * ═══════════════════════════════════════════════════════════
 *
 * ─── VAQT MANTIĞI ───
 *
 * Avval splash HAR DOIM 3.8 soniya turardi — internet tez bŏlib,
 * ma'lumot 0.4 soniyada kelgan taqdirda ham. Foydalanuvçi har
 * oçilişda 3 soniyani behuda kutardi.
 *
 * Endi uç şart birga işlaydi:
 *   MIN_MS  — kamida şunça turadi, brend kŏrinsin va ekran
 *             "çaqnab" ŏtib ketmasin;
 *   ma'lumot tayyor bŏlişi — asosiy sŏrovlar tugaşi bilan yopiladi;
 *   MAX_MS  — bundan ortiq HEÇ QAÇON uşlab turmaydi. Internet
 *             sekin bŏlsa yoki server javob bermasa ham ilova
 *             oçiladi: boş sahifada skeletlar bor, bŏş ekran emas.
 *
 * Amalda: tez internetda ~1.2s, sekinda 3.5s.
 *
 * ─── MEDIA ───
 *
 * Video (webm/mp4) bŏlsa — ŏşa işlatiladi, çunki u GIF'dan
 * ~10 barobar yeñil va sifatliroq. Fayl hali qŏyilmagan bŏlsa
 * avtomatik GIF'ga qaytadi — kodga tegiş şart emas.
 */

const MIN_MS = 1200;
const MAX_MS = 3500;
const FADE_MS = 400;

/*
 * Video manbalari. Brauzer birinçi qŏllab-quvvatlaganini oladi
 * (webm yeñilroq, mp4 — iOS uçun kafolat).
 *
 * Şu fayllar public/ ga qŏyilişi bilan splash ŏzi videoga
 * ŏtadi. Yŏq bŏlsa — GIF.
 */
const VIDEO_SOURCES = [
  { src: '/splash-courier.webm', type: 'video/webm' },
  { src: '/splash-courier.mp4', type: 'video/mp4' },
];

const GIF_SRC = '/splash-courier.gif';

/*
 * Video yŏqligi bir marta aniqlansa, şu sessiyada qayta
 * urinilmaydi — ortiqça sŏrov ketmasin.
 */
let videoUnavailable = false;

export function Splash({ onDone }) {
  const queryClient = useQueryClient();

  const [leaving, setLeaving] = useState(false);
  const [useGif, setUseGif] = useState(videoUnavailable);

  const doneRef = useRef(false);
  const leftRef = useRef(false);
  const prefetchedRef = useRef(false);
  const onDoneRef = useRef(onDone);

  onDoneRef.current = onDone;

  /** Splash yopilishi — faqat bir marta. */
  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDoneRef.current?.();
  }, []);

  /** Ketiş animatsiyasi, sŏng yopish. */
  const leave = useCallback(() => {
    if (leftRef.current) return;
    leftRef.current = true;
    setLeaving(true);
    setTimeout(finish, FADE_MS);
  }, [finish]);

  /**
   * Boş sahifa ma'lumotlarini oldindan yuklash.
   *
   * Promise qaytaradi — splash aynan şu tugaşini kutadi.
   * `allSettled`: bitta sŏrov xato bersa ham qolganini kutamiz
   * va splash baribir yopiladi.
   */
  const prefetch = useCallback(() => {
    if (prefetchedRef.current) return Promise.resolve();
    prefetchedRef.current = true;

    const queries = [
      { queryKey: ['restaurants'], queryFn: ({ signal }) => api.getRestaurants({ signal }) },
      { queryKey: ['dishes', 'trending'], queryFn: ({ signal }) => api.getTrendingDishes({ signal }) },
      // Boş sahifadagi «Super Çegirmalar» / «Tavsiya qilamiz»
      // qatorlari — HomePage bilan aynan bir xil kalit
      dishFeedQuery({ discounted: true }),
      dishFeedQuery({ discounted: false }),
      { queryKey: ['dishes', 'all'], queryFn: ({ signal }) => api.getAllDishes({ signal }) },
      { queryKey: ['banners'], queryFn: ({ signal }) => api.getBanners({ signal }) },
    ];

    return Promise.allSettled(queries.map((query) => queryClient.prefetchQuery(query)));
  }, [queryClient]);

  useEffect(() => {
    const startedAt = Date.now();
    const timers = [];

    // index.html'dagi boot-kadr (native ekran bilan bir xil) — React kadri çizilgaç olib taşlanadi: ŏtiş sezilmaydi
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => {
      try {
        document.getElementById('boot')?.remove();
        document.documentElement.classList.remove('boot-on');
      } catch { /* */ }
    }));

    // Sŏrovlar darhol boşlanadi — media yuklanişini kutmaydi
    prefetch().then(() => {
      // Ma'lumot tayyor: MIN_MS tŏlgan bŏlsa darhol, aks holda kutamiz
      const wait = Math.max(0, MIN_MS - (Date.now() - startedAt));
      timers.push(setTimeout(leave, wait));
    });

    // Yuqori çegara — sekin internetda ham uşlab turmaydi
    timers.push(setTimeout(leave, MAX_MS));

    // Favqulodda zaxira: oq ekranda qolib ketmasin
    timers.push(setTimeout(finish, MAX_MS + FADE_MS + 600));

    return () => { cancelAnimationFrame(raf); timers.forEach(clearTimeout); };
  }, [prefetch, leave, finish]);

  /** Video topilmadi yoki oçilmadi — GIF'ga qaytamiz. */
  const handleVideoError = useCallback(() => {
    videoUnavailable = true;
    setUseGif(true);
  }, []);

  return (
    <div className={`splash ${leaving ? 'splash--leaving' : ''}`} aria-hidden="true">
      {useGif ? (
        <img
          className="splash__media"
          src={GIF_SRC}
          alt=""
          draggable="false"
          /*
           * fetchPriority — brauzer GIF'ni birinchi navbatda yuklaydi.
           * decoding="async" — dekodlash asosiy oqimni bloklamaydi.
           */
          fetchPriority="high"
          decoding="async"
        />
      ) : (
        <video
          className="splash__media"
          /*
           * poster QŎYILMAYDI: splash-poster.jpg — eski splaşniñ
           * boşqa surati. Video yuklañunça fon rañi kŏrinadi,
           * u GIF/video foni bilan bir xil.
           */
          autoPlay
          muted
          playsInline
          preload="auto"
          onError={handleVideoError}
        >
          {VIDEO_SOURCES.map((s) => (
            <source key={s.src} src={s.src} type={s.type} onError={handleVideoError} />
          ))}
        </video>
      )}
    </div>
  );
}
