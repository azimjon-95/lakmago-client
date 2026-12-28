import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/api';
import { dishFeedQuery } from '@/hooks/queries';
import { useUser } from '@/store/user';
import { useDistrictMeta } from '@/store/district';
import { initSectionTheme } from '@/store/section';
import { DISTRICT_SELECTOR_ENABLED } from '@/lib/districtFlags';
import { isTelegramEnv } from '@/lib/telegram';
import { splashStatusBar } from '@/lib/statusBar';
import { isContentReady, isPageMounted, markPageMounted, shouldLeave, visibleSince } from '@/lib/splashGate';

/*
 * ═══════════════════════════════════════════════════════════
 * SPLASH — OCHILISH EKRANI (boshqaruvchi)
 * ═══════════════════════════════════════════════════════════
 *
 * Splashning O'ZI — index.html'dagi #boot (kuryer animatsiyasi, fon, uslublar). U HTML bilan birga, React'dan OLDIN
 * chiziladi va <html class="boot-on"> turguncha sahifa umuman ko'rinmaydi. Avval splash React ichida, tayyor bosh sahifa
 * USTIGA qo'yilardi — Telegram oynani to'liq ekranga cho'zayotganda ostidagi sahifa ko'rinib qolardi.
 *
 * Bu komponent hech narsa chizmaydi: ma'lumotni oldindan so'raydi va sahifa tayyor bo'lgach (lib/splashGate.js)
 * #boot'ni yumshoq yopadi. Kuryerni index.html dagi window.__splash chizadi: public/splash/ (worker), zaxira — splash-courier.svg.
 */
const FADE_MS = 400;   // index.html'dagi #boot transition bilan bir xil
const TICK_MS = 80;

export function Splash({ onDone }) {
  const queryClient = useQueryClient();
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  // Bosh sahifa ma'lumotlari — sahifa so'rashidan oldin boshlanadi
  useEffect(() => {
    [
      { queryKey: ['restaurants'], queryFn: ({ signal }) => api.getRestaurants({ signal }) },
      { queryKey: ['dishes', 'trending'], queryFn: ({ signal }) => api.getTrendingDishes({ signal }) },
      // «Super Chegirmalar» / «Tavsiya qilamiz» qatorlari — HomePage bilan aynan bir xil kalit
      dishFeedQuery({ discounted: true }),
      dishFeedQuery({ discounted: false }),
      { queryKey: ['dishes', 'all'], queryFn: ({ signal }) => api.getAllDishes({ signal }) },
      { queryKey: ['banners'], queryFn: ({ signal }) => api.getBanners({ signal }) },
    ].forEach((query) => { queryClient.prefetchQuery(query); });
  }, [queryClient]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('boot-on');   // odatda index.html skripti qo'ygan
    window.__splash?.start();
    const mountedAt = Date.now();
    const inTelegram = isTelegramEnv();
    let readySince = null;
    let fade = 0;

    const tick = setInterval(() => {
      const now = Date.now();
      const ready = isContentReady({
        pageMounted: isPageMounted(),
        districtReady: !DISTRICT_SELECTOR_ENABLED || useDistrictMeta.getState().ready,
        authStatus: useUser.getState().authStatus,
        queries: queryClient.getQueryCache().getAll(),
      });
      readySince = ready ? readySince ?? now : null;
      const shownAt = visibleSince({ posterAt: window.__splash?.shownAt, mountedAt, inTelegram });
      if (!shouldLeave({ now, mountedAt, shownAt, readySince })) return;

      clearInterval(tick);
      root.classList.replace('boot-on', 'boot-leaving');
      initSectionTheme();            // Telegram tepa qismi splash rangidan sahifa rangiga
      splashStatusBar(false);        // soat/batareya: to'q splashdagi oq ikonkalardan sahifa holatiga
      fade = setTimeout(() => {
        window.__splash?.stop();
        document.getElementById('boot')?.remove();
        root.classList.remove('boot-leaving');
        onDoneRef.current?.();
      }, FADE_MS);
    }, TICK_MS);

    return () => { clearInterval(tick); clearTimeout(fade); };
  }, [queryClient]);

  return null;
}

/** App'dagi Suspense ichida: sahifa kodi yuklanib chizilgach bir marta ishlaydi (fallback paytida ishlamaydi). */
export function PageMounted() {
  useEffect(markPageMounted, []);
  return null;
}
