import { QueryClient } from '@tanstack/react-query';
import { restorePersistedQueries, persistQueries } from './queryPersist';

// Bitta umumiy kesh. Alohida modul: çiqişda (lib/session.js) oldiñi foydalanuvçi ma'lumotlarini tozalaş uchun.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60_000,        // 5 daqiqa "yañi" — keraksiz refetch bŏlmaydi
      gcTime: 30 * 60_000,          // 30 daqiqa cache saqlanadi (tez qaytish)
      refetchOnWindowFocus: false,   // fokusda qayta sŏramaydi
      refetchOnReconnect: true,      // internet tiklanganda yangilaydi
      retry: 2,                      // xatoda 2 marta qayta urinadi
      retryDelay: (n) => Math.min(1000 * 2 ** n, 8000),
    },
  },
});

/*
 * Ommaviy katalog keşi (restoran/menyu/dŏkon bŏlimlari) qurilmada saqlanadi — keyiñi
 * oçilişda sahifa darhol çiqadi, fonda yañilanadi (lib/queryPersist.js). Birinçi
 * render'dan OLDIN tiklanadi (modul yuklanişida, sinxron).
 */
if (typeof window !== 'undefined') {
  restorePersistedQueries(queryClient);
  persistQueries(queryClient);
}
