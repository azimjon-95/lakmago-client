import { useCallback, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { resolveBack } from '@/lib/backRoute';
import { useSection } from '@/store/section';

/*
 * ORQAGA — Telegram "Назад" tugmasi va sahifalardagi ŏqlar uçun yagona amal. Qoida: lib/backRoute.js
 *
 * Iz (trail): react-router har tarix yozuviga `history.state.idx` yozadi. Har joy ŏzgarganda
 * trail[idx] = pathname deb eslab qolamiz → oldiñi ILOVA içidagi sahifa = trail[idx - 1].
 * idx = 0 bŏlsa (havola orqali `replace` bilan oçilgan yoki birinçi sahifa) — oldiñi sahifa YŎQ.
 */
const trail = [];
const idxNow = () => window.history.state?.idx ?? 0;

/** App içida BIR MARTA çaqiriladi (useTelegramBack orqali): qaysi yozuvda qaysi sahifa turganini yozib boradi. */
export function useTrackTrail() {
  const { pathname } = useLocation();
  useEffect(() => { trail[idxNow()] = pathname; }, [pathname]);
}

/** @returns {() => boolean} orqaga qaytaradi; boş sahifada heç narsa qilmaydi va false qaytaradi (yopish çaqiruvçida) */
export function useBack() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return useCallback(() => {
    const idx = idxNow();
    const prev = idx > 0 ? (trail[idx - 1] ?? null) : null;
    const { section, setSection } = useSection.getState();
    const r = resolveBack({ pathname, prev, section });
    if (r.action === 'close') return false;
    // Bŏlim avval ŏzgaradi: aks holda `/` ga qaytganda boş sahifa Market'ga qaytarib yuboradi
    if (r.section) setSection(r.section);
    if (r.action === 'history') navigate(-1);
    else navigate(r.to, { replace: true });
    return true;
  }, [navigate, pathname]);
}
