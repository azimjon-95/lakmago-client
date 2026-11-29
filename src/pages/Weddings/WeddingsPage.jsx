import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useUser } from '@/store/user';
import { useSection } from '@/store/section';
import { useWeddingFrame } from '@/store/weddingFrame';
import { useI18n } from '@/i18n';
import { useFeatures } from '@/hooks/queries';
import { setTelegramSurfaceColor, applySectionTheme } from '@/lib/telegram';
import { saveWeddingSurface } from '@/lib/lastHome';
import '@/components/WeddingHost/WeddingHost.css';

/*
 * /weddings va /weddings/venue/:slug — tŏyxonalar sahifasi.
 * Sayt ŏzi doimiy iframe'da (components/WeddingHost) turadi; bu sahifa uni
 * faqat KŎRSATADI (va çuqur havola bŏlsa kerakli sahifani oçtiradi).
 */
/* Tŏyxonalar fonlari: hero rasminiñ tŏq tusi va sahifaniñ iliq fil suyagi rañi */
const WEDDING_SURFACE = { dark: '#1E1A16', light: '#FBF7F2' };

export function WeddingsPage() {
  const navigate = useNavigate();
  const { slug } = useParams();
  const { t } = useI18n();
  const authStatus = useUser((s) => s.authStatus);
  const { data: features, isLoading } = useFeatures(authStatus);
  const setVisible = useWeddingFrame((s) => s.setVisible);
  const setPath = useWeddingFrame((s) => s.setPath);
  const tone = useWeddingFrame((s) => s.tone);
  const allowed = Boolean(features?.wedding);

  useEffect(() => {
    // Chuqur havola: faqat xavfsiz slug
    setPath(slug && /^[a-z0-9-]{1,80}$/i.test(slug) ? `/venue/${slug}` : '/');
  }, [slug, setPath]);

  useEffect(() => {
    if (!allowed) return undefined;
    setVisible(true);
    return () => {
      setVisible(false);
      setPath('/');
      applySectionTheme(useSection.getState().section);
    };
  }, [allowed, setVisible, setPath]);

  /*
   * Telegram tepa qismi (status bar, "Назад" / "⌄ ⋯") sayt fonidan rañ oladi:
   * rasm ustida tŏq -> oq belgilar; oç foña aylantirilganda -> qora belgilar.
   * Çiqişda yuqoridagi effekt bŏlim rañini qaytaradi.
   */
  useEffect(() => {
    if (!allowed) return;
    const color = WEDDING_SURFACE[tone] ?? WEDDING_SURFACE.dark;
    setTelegramSurfaceColor(color);
    saveWeddingSurface(color);
  }, [allowed, tone]);

  if (!isLoading && !allowed) {
    return (
      <div className="weddings weddings--msg is-visible">
        <p>{t('marketUnavailable')}</p>
        <button type="button" onClick={() => navigate('/')}>{t('goHome')}</button>
      </div>
    );
  }
  return null;
}
