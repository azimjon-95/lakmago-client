import { useCallback, useEffect, useRef, useState } from 'react';
import { useI18n } from '@/i18n';
import { Icon } from '@/components/Icon';
import { haptic } from '@/lib/telegram';
import { isNativeApp, storeUrlFor } from '@/lib/clientInfo';
import { isOptedIn, permissionState, pushAvailable, setOptIn } from '@/lib/promoPush';
import { api } from '@/api';
import './PromoPush.css';

/**
 * Profil → "Taom takliflari": reklama push'ini yoqish/ŏchirish (Apple 4.5.4: ŏçiriş imkoni ilova içida).
 * Faqat iOS/Android ilovada kŏrinadi. Standart — YOQIQ (mijoz ŏçirmagan bŏlsa).
 *  • Bosilganda kalit DARHOL suriladi (kutib qolmaydi), natija kelgaç haqiqiy holatga keltiriladi.
 *  • Tizimda rad etilgan bŏlsa — telefon sozlamalari ochiladi.
 *  • Eski ilova build'ida push plagini yŏq — "ilovani yañilañ" va dŏkon ochiladi.
 */
export function PushToggle() {
  const { t } = useI18n();
  const available = pushAvailable();
  const [on, setOn] = useState(isOptedIn());
  const [denied, setDenied] = useState(false);
  const busy = useRef(false);

  const sync = useCallback(async () => {
    const p = await permissionState();
    setDenied(p === 'denied');
    // Ruxsat hali sŏralmagan bŏlsa ham tanlov kŏrinadi (yoqiq) — bosilganda ruxsat sŏraladi
    setOn(isOptedIn() && p !== 'denied' && p !== 'unsupported');
  }, []);

  useEffect(() => {
    if (!isNativeApp() || !available) return undefined;
    sync();
    // Sozlamalardan qaytganda holat yangilanadi
    const onVis = () => { if (!document.hidden) sync(); };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [sync, available]);

  if (!isNativeApp()) return null;

  const openStore = async () => {
    haptic();
    const cfg = await api.getAppConfig().catch(() => null);
    const url = storeUrlFor(cfg);
    const { openStore: open } = await import('@/lib/appUpdate');
    await open(url).catch(() => {});
  };

  const toggle = async () => {
    if (busy.current) return;
    busy.current = true;
    haptic();
    const want = !on;
    setOn(want);                                   // darhol javob — tugma "qotgan"dek tuyulmasin
    try {
      const r = await setOptIn(want);
      if (r === 'denied') setDenied(true);
    } finally {
      await sync();
      busy.current = false;
    }
  };

  if (!available) {
    return (
      <button type="button" className="profile-row pp-row" onClick={openStore} data-testid="push-toggle">
        <Icon name="bell" size={18} color="var(--brand)" />
        <div className="profile-row__body">
          <div className="profile-row__value">{t('pushToggleTitle')}</div>
          <div className="profile-row__label">{t('pushUpdateHint')}</div>
        </div>
        <Icon name="chevronRight" size={16} color="var(--text-3)" />
      </button>
    );
  }

  return (
    <button type="button" className="profile-row pp-row" onClick={toggle} data-testid="push-toggle" role="switch" aria-checked={on} aria-label={t('pushToggleTitle')}>
      <Icon name="bell" size={18} color="var(--brand)" />
      <div className="profile-row__body">
        <div className="profile-row__value">{t('pushToggleTitle')}</div>
        <div className="profile-row__label">{denied ? t('pushDeniedHint') : t('pushToggleHint')}</div>
      </div>
      <span className="pp-switch" aria-hidden="true" data-on={on ? '1' : '0'} />
    </button>
  );
}
