import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  normalizeCoverUrls, optimizeCoverUrl, nextCoverIndex, coverIndexFromScroll, COVER_AUTOPLAY_MS, COVER_RESUME_MS,
} from '@/lib/coverImages';

/*
 * RESTORAN ICHKI SAHIFASI MUQOVASI — SLAYDER (restoran sozlamalarida yuklangan ≤6 rasm).
 *
 * XATOSIZ ORQAGA MOSLIK: bu qatlam RestaurantBanner (hozirgi ko'rinish) USTIDA turadi. Rasm kelmagan/yuklanmagan/
 * xato bergan slayd shaffof qoladi → ostidagi hozirgi banner ko'rinib turadi. Hamma rasm xato bersa — slayder
 * butunlay yo'qoladi va hozirgi banner qoladi. Hech qachon bo'sh/singan rasm ko'rinmaydi.
 *
 * Ishlashi: CSS scroll-snap (barmoq bilan silliq suriladi, native), avto-aylanish har COVER_AUTOPLAY_MS.
 * Avto-aylanish to'xtaydi: barmoq tegsa (qo'lda surgandan keyin COVER_RESUME_MS dan so'ng davom), sahifa fonga o'tsa,
 * muqova ekrandan chiqsa, "harakatni kamaytirish" yoqilgan bo'lsa. 1 ta rasm — nuqtalar ham, aylanish ham yo'q.
 */
export function RestaurantCoverSlider({ images, name = '', onOpen, controlRef }) {
  const urls = useMemo(() => normalizeCoverUrls(images), [images]);
  const [failed, setFailed] = useState(() => new Set());
  const [loaded, setLoaded] = useState(() => new Set());
  const [active, setActive] = useState(0);
  const trackRef = useRef(null);
  const rootRef = useRef(null);
  const pausedUntil = useRef(0);
  const visible = useRef(true);
  const raf = useRef(0);
  const down = useRef({ x: 0, y: 0 });

  const slides = useMemo(() => urls.filter((u) => !failed.has(u)), [urls, failed]);
  const n = slides.length;

  // Ro'yxat o'zgarsa (boshqa restoran) holat tozalanadi
  useEffect(() => { setFailed(new Set()); setLoaded(new Set()); setActive(0); if (trackRef.current) trackRef.current.scrollLeft = 0; }, [urls]);

  const goTo = useCallback((i, smooth = true) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollTo({ left: i * el.clientWidth, behavior: smooth ? 'smooth' : 'auto' });
  }, []);

  const onScroll = useCallback(() => {
    if (raf.current) return;
    raf.current = requestAnimationFrame(() => {
      raf.current = 0;
      const el = trackRef.current;
      if (el) setActive(coverIndexFromScroll(el.scrollLeft, el.clientWidth, n));
    });
  }, [n]);

  const pause = useCallback(() => { pausedUntil.current = Date.now() + COVER_RESUME_MS; }, []);

  // Avto-aylanish
  useEffect(() => {
    if (n < 2) return undefined;
    let reduce = false;
    try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { /* eski brauzer */ }
    if (reduce) return undefined;
    const t = setInterval(() => {
      if (document.hidden || !visible.current || Date.now() < pausedUntil.current) return;
      const el = trackRef.current;
      if (!el) return;
      goTo(nextCoverIndex(coverIndexFromScroll(el.scrollLeft, el.clientWidth, n), n));
    }, COVER_AUTOPLAY_MS);
    return () => clearInterval(t);
  }, [n, goTo]);

  // Muqova ko'rinmasa (pastga skroll) aylanmaydi
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([e]) => { visible.current = e.isIntersecting; }, { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => () => { if (raf.current) cancelAnimationFrame(raf.current); }, []);

  // Ekran kengligi o'zgarsa (burilish) faol slaydda qoladi
  useEffect(() => {
    const onResize = () => goTo(active, false);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [active, goTo]);

  // Tashqaridan (pastga tortib ochish) joriy slayddan galereyani ochish uchun; rasm bo'lmasa — null
  useEffect(() => {
    if (!controlRef) return undefined;
    controlRef.current = n > 0 && onOpen ? () => onOpen(active, slides) : null;
    return () => { controlRef.current = null; };
  }, [controlRef, n, onOpen, active, slides]);

  if (n === 0) return null;

  return (
    <div className={`rp-cover${onOpen ? ' is-tappable' : ''}`} ref={rootRef} role="group" aria-roledescription="carousel" aria-label={name}>
      <div
        className="rp-cover__track"
        ref={trackRef}
        onScroll={onScroll}
        onPointerDown={(e) => { down.current = { x: e.clientX, y: e.clientY }; pause(); }}
        onClick={(e) => {
          // Faqat BOSISH (surish emas) galereyani ochadi
          if (!onOpen || Math.abs(e.clientX - down.current.x) > 8 || Math.abs(e.clientY - down.current.y) > 8) return;
          onOpen(active, slides);
        }}
        onTouchStart={pause}
        onWheel={pause}
      >
        {slides.map((u, i) => (
          <div className="rp-cover__slide" key={u} aria-hidden={i !== active}>
            <img
              src={optimizeCoverUrl(u)}
              alt=""
              className={loaded.has(u) ? 'is-on' : ''}
              loading={i === 0 ? 'eager' : 'lazy'}
              decoding="async"
              draggable="false"
              onLoad={() => setLoaded((s) => (s.has(u) ? s : new Set(s).add(u)))}
              onError={() => setFailed((s) => new Set(s).add(u))}
            />
          </div>
        ))}
      </div>
      {n > 1 && (
        <div className="rp-cover__dots" aria-hidden="true">
          {slides.map((u, i) => <i key={u} className={i === active ? 'is-active' : ''} />)}
        </div>
      )}
    </div>
  );
}
