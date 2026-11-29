import { useEffect } from 'react';
import { useSection } from '@/store/section';

/*
 * Restoran / dŏkon / taom sahifasi oçilganda bŏlimni (Lokma Go yoki Lokma Market) MAZMUÑA moslaydi.
 * Havola orqali (startapp=rest_…) kirilganda bŏlim hali `go` bŏlişi mumkin, lekin oçilgan joy dŏkon —
 * rañlar, pastki menyu va "Назад" (dŏkon → Market boş sahifasi) tŏğri bŏlişi uchun.
 * `isStore` — undefined bŏlsa (ma'lumot hali yuklanmagan) heç narsa qilmaydi.
 */
export function useSyncSection(isStore) {
  const setSection = useSection((s) => s.setSection);
  useEffect(() => {
    if (typeof isStore !== 'boolean') return;
    setSection(isStore ? 'market' : 'go');
  }, [isStore, setSection]);
}
