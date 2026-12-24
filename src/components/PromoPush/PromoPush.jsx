import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useI18n } from '@/i18n';
import { useDistrict } from '@/store/district';
import { useUser } from '@/store/user';
import { isNativeApp } from '@/lib/clientInfo';
import {
  setPushNavigator, setPushContext, shouldAutoAskOs, acceptConsent,
  refreshPushRegistration, isOptedIn,
} from '@/lib/promoPush';
import { api } from '@/api';

const FIRST_DELAY_MS = 2500;
const RETRY_MS = 5000;
const MAX_WAIT_MS = 90_000;

/**
 * Ilova uchun push ko'prigi (faqat iOS/Android; veb/Telegramda hech narsa qilmaydi):
 *  • bildirishnoma bosilsa — router orqali taom sahifasiga o'tish;
 *  • til, tuman, hisob o'zgarsa — serverga yangilash (rozi bo'lsa);
 *  • BIR MARTA tizimning o'z bildirishnoma oynasi (iOS/Android): splash tugab ~2.5 s keyin, boshqa oyna ochiq bo'lmasa.
 *    Ilova ichida oraliq oyna yo'q (egasi qarori 2026-12-24). Ilovani bloklamaydi.
 */
export function PromoPush() {
  const navigate = useNavigate();
  const { lang } = useI18n();
  const district = useDistrict((s) => s.activeDistrictId) || '';
  const userId = useUser((s) => s.user?.id || s.user?._id || '');
  const firstSync = useRef(true);

  useEffect(() => {
    if (!isNativeApp()) return undefined;
    setPushNavigator((url) => navigate(url));
    return () => setPushNavigator(null);
  }, [navigate]);

  // Til / tuman / hisob — serverga (faqat rozi bo'lsa). Birinchi render'da pushBoot o'zi ro'yxatdan o'tkazadi.
  useEffect(() => {
    setPushContext({ district });
    if (!isNativeApp() || !isOptedIn()) return;
    if (firstSync.current) { firstSync.current = false; return; }
    api.pushPrefs({ lang, district }).catch(() => {});
  }, [lang, district]);
  useEffect(() => { if (userId) refreshPushRegistration(); }, [userId]);

  // Tizim oynasi: bir marta, boshqa modal (reklama, yangilanish, kirish) ochiq bo'lmaganda
  useEffect(() => {
    if (!isNativeApp()) return undefined;
    let stopped = false;
    let timer;
    const started = Date.now();
    const tryShow = async () => {
      if (stopped) return;
      if (!(await shouldAutoAskOs())) return;
      const busy = document.querySelector('[aria-modal="true"], [role="dialog"], .ocm-overlay, .pmx-backdrop, .aup');
      if (busy || document.hidden) {
        if (Date.now() - started < MAX_WAIT_MS) timer = setTimeout(tryShow, RETRY_MS);
        return;
      }
      if (stopped) return;
      acceptConsent();   // tizim oynasi; natija (ruxsat/rad) ichida saqlanadi
    };
    timer = setTimeout(tryShow, FIRST_DELAY_MS);
    return () => { stopped = true; clearTimeout(timer); };
  }, []);

  return null;
}
