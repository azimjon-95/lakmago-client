import { useEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

/*
 * Har yañi sahifa TEPADAN boşlanadi (Lokma Go, Market, Qidiruv, Buyurtmalar, Profil — pastki menyudan ham, havoladan ham).
 * Hujjat scrolli umumiy bŏlgani uçun avval oldiñi sahifaniñ pastki joyi yañi sahifaga ŏtib qolardi.
 * "Orqaga" (POP) — ŏzgarmaydi: mijoz rŏyxatdagi joyiga qaytadi. Faqat yŏl (pathname) ŏzgarsa; ?filtr ŏzgarişi tegmaydi.
 * Router startTransition rejimida — effekt yañi sahifa çizilgandan KEYIN işlaydi (eski sahifa sakramaydi).
 */
export function ScrollToTop() {
  const { pathname } = useLocation();
  const type = useNavigationType();
  useEffect(() => {
    if (type === 'POP') return;
    try { window.scrollTo(0, 0); } catch { /* DOM yŏq */ }
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
