import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import { useT } from '@/i18n';
import { useLockScroll } from '@/hooks/useLockScroll';
import { useModalBackClose } from '@/hooks/useModalBackClose';
import { useUser } from '@/store/user';
import { isTelegramEnv, authenticateWithTelegram } from '@/lib/telegram';
import { joinUserRoom } from '@/lib/socket';
import { syncGuestAddresses } from '@/lib/syncGuestAddresses';
import { TelegramLoginCard } from './TelegramLoginCard';
import { LokmaSignIn } from './LokmaSignIn';
import './AuthGateModal.css';

function initialsOf(first, last) {
  const f = (first || '').trim()[0] || '';
  const l = (last || '').trim()[0] || '';
  return (f + l).toUpperCase() || 'US';
}

/*
 * Order/booking submit paytida (guest holatda) oçiladigan auth
 * modal — useRequireAuth() orqali boshqariladi.
 *
 * MUHIM ARXITEKTURA QARORI (Telegram içida): App.jsx boot vaqtida
 * authenticateWithTelegram() ALLAQAÇON fonda işga tuşirilgan
 * (mavjud silent-auth mexanizmi — bu bosqiçda ŏzgartirilmadi).
 * Odatiy holatda bu modal Telegram içida DEYARLI HEÇ QAÇON
 * oçilmaydi — useRequireAuth() token borligini tekşiradi, va
 * auth odatda checkout'gaça allaqaçon tugagan bŏladi.
 *
 * Agar modal BARIBIR oçilsa (kam uçraydigan holat — masalan
 * mijoz JUDA tez checkout bossa, auth hali fonda ketayotgan
 * bŏlsa), bu komponent authenticateWithTelegram()NI QAYTA
 * ÇAQIRMAYDI — buniñ ŏrniga useUser store'dagi authStatus'ni
 * kuzatadi va App.jsx'dagi fon jarayoni tugaşini kutadi (spinner).
 * Faqat authStatus==='failed' bŏlsa (fon jarayon xato bergan
 * bŏlsa) — "Qayta uriniş" tugmasi authenticateWithTelegram()ni
 * bitta marta qŏlda chaqiradi.
 *
 * Browser (Safari) holatida — TelegramLoginCard (Login Widget,
 * mavjud, ŏzgartirilmagan) kŏrsatiladi.
 */
export function AuthGateModal({ open, onSuccess, onClose, reason = 'order' }) {
  const t = useT();
  useLockScroll(open);
  useModalBackClose(open, onClose);

  const updateUser = useUser((s) => s.updateUser);
  const setAuthStatus = useUser((s) => s.setAuthStatus);
  const authStatus = useUser((s) => s.authStatus);
  const currentUser = useUser((s) => s.user);

  // Brauzer/native: asosiy yŏl — bot havolasi (LokmaSignIn); "Boşqa usul" — eski Telegram Login Widget
  const [useWidget, setUseWidget] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState(null);

  // ===== Manzil sinxronlaş holati (guest tempId address -> server) =====
  const [syncingAddresses, setSyncingAddresses] = useState(false);
  const [addressSyncError, setAddressSyncError] = useState(null);
  const pendingProfileRef = useRef(null);
  const telegramSyncStartedRef = useRef(false);

  const inTelegram = isTelegramEnv();

  /*
   * Guest holatida CartPage/AddressFlow orqali LOCAL qŏşilgan
   * manzillar 'addr' + Date.now() kŏrinişidagi vaqtinçalik ID
   * bilan belgilanadi (store/user.js, addAddress()) — bu tekşiruv
   * endi lib/syncGuestAddresses.js içida (umumiy, App.jsx bilan
   * baham kŏriladi).
   */

  /*
   * ASOSIY TUZATIŞ: profil maydonlari YOZILGANDAN keyin,
   * loadAddresses() DARHOL çaqirilmaydi — avval guest tempId
   * manzillari (agar bŏlsa) SERVERGA ketma-ket saqlanadi
   * (syncGuestAddresses(), lib/syncGuestAddresses.js — App.jsx
   * bilan UMUMIY), VA şundan KEYIÑINA loadAddresses() chaqiriladi.
   *
   * ILGARI: loadAddresses() darhol çaqirilardi -> serverda hali
   * mavjud bŏlmagan (guest holatida 401 bilan saqlanmagan) yañi
   * manzil, serverniñ (bŏsh yoki eski) rŏyxati bilan DARHOL
   * ezib taşlanardi -> selectedAddress undefined bŏlib qolardi
   * -> confirmAndSubmit() da crash.
   *
   * Xato bŏlsa: tŏxtaydi, aniq xabar kŏrsatadi, onSuccess()
   * ÇAQIRILMAYDI (demak order davom etmaydi), local manzil
   * ŏzgarişsiz qoladi (yŏqotilmaydi). Muvaffaqiyatli yuborilgan
   * har bir manzil DARHOL local state'ga (real ID bilan) yoziladi
   * (syncGuestAddresses() içida) — şuniñ uçun "Qayta uriniş"
   * bosilsa, ALLAQAÇON saqlañan manzil QAYTA POST qilinmaydi
   * (duplicate yŏq).
   */
  async function finishWithAddressSync(profile) {
    setSyncingAddresses(true);
    setAddressSyncError(null);

    const result = await syncGuestAddresses();
    if (!result.ok) {
      // Xato — TŎXTAYMIZ. loadAddresses() ÇAQIRILMAYDI, onSuccess()
      // ÇAQIRILMAYDI (order/booking davom etmaydi). Local manzil(lar)
      // (hali tempId bilan) ŏzgarişsiz — heç narsa yŏqolmadi.
      setSyncingAddresses(false);
      setAddressSyncError(result.error || t('addressSyncFailed'));
      pendingProfileRef.current = profile;
      return;
    }

    const loadAddresses = useUser.getState().loadAddresses;
    await loadAddresses?.();

    setSyncingAddresses(false);
    const uid = profile._id || profile.id;
    if (uid) joinUserRoom(uid);
    onSuccess?.(profile);
  }

  const retryAddressSync = () => {
    if (pendingProfileRef.current) finishWithAddressSync(pendingProfileRef.current);
  };

  // Profilni store'ga yozadi — App.jsx'dagi applyProfile() bilan
  // BIR XIL maydonlar (ikkalasi ham authenticateWithTelegram() /
  // Login Widget'dan bir xil şakldagi profil obyekti oladi).
  const applyProfile = (profile) => {
    updateUser({
      telegramId: profile.telegramId,
      firstName: profile.firstName,
      lastName: profile.lastName,
      username: profile.username,
      languageCode: profile.languageCode,
      isPremium: profile.isPremium,
      photoUrl: profile.photoUrl,
      photoInitials: initialsOf(profile.firstName, profile.lastName),
      phone: currentUser.phone ?? profile.phone ?? null,
      addresses: currentUser.addresses?.length ? currentUser.addresses : profile.addresses ?? [],
      verified: true,
    });
    setAuthStatus('done');
    finishWithAddressSync(profile);
  };

  /*
   * Telegram içida: fon jarayoni (App.jsx) tugaşini kuzatamiz —
   * yañi authenticateWithTelegram() çaqiruvi YŎQ, faqat holatni
   * kutamiz. authStatus 'done' bŏlib qolsa — modal darhol yopiladi.
   *
   * MUHIM: bu yŏl App.jsx'niñ ŎZI profil maydonlarini ALLAQAÇON
   * yozgan (applyProfile, App.jsx'da) — şuniñ uçun bu yerda
   * qayta updateUser() çaqirilmaydi, FAQAT manzil-sinxronlash
   * (finishWithAddressSync) işga tuşiriladi — aks holda Telegram
   * içida ham xuddi şu manzil-yŏqolish xatosi (endi şu joyda)
   * takrorlanardi.
   */
  useEffect(() => {
    if (!open || !inTelegram) return;
    if (authStatus === 'done' && !telegramSyncStartedRef.current) {
      telegramSyncStartedRef.current = true;
      finishWithAddressSync(currentUser);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, inTelegram, authStatus]);

  const retryTelegramAuth = async () => {
    setRetrying(true);
    setRetryError(null);
    try {
      const profile = await authenticateWithTelegram();
      applyProfile(profile);
    } catch (e) {
      setRetryError(e.message || t('signInFailed'));
    } finally {
      setRetrying(false);
    }
  };

  if (!open) return null;

  return (
    <div className="authgate-overlay" onClick={onClose}>
      <div className="authgate-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="authgate-handle" />

        <button onClick={onClose} className="authgate-close" aria-label={t('close')}>
          <Icon name="x" size={16} color="var(--muted)" />
        </button>

        <div className="authgate-body">
          {addressSyncError ? (
            <div className="authgate-telegram">
              <div className="authgate-telegram__icon"><Icon name="pin" size={38} color="var(--brand-text)" /></div>
              <h2 className="authgate-telegram__title">{t('addressSyncFailedTitle')}</h2>
              <p className="authgate-telegram__text">{addressSyncError}</p>
              <button onClick={retryAddressSync} className="authgate-telegram__retry">
                {t('retry')}
              </button>
            </div>
          ) : inTelegram ? (
            <div className="authgate-telegram">
              <div className="authgate-telegram__icon"><Icon name="utensils" size={38} color="var(--brand-text)" /></div>
              <h2 className="authgate-telegram__title">{t('signingIn')}</h2>

              {authStatus === 'failed' && !retrying ? (
                <>
                  <p className="authgate-telegram__text">{retryError || t('signInFailed')}</p>
                  <button onClick={retryTelegramAuth} className="authgate-telegram__retry">
                    {t('retry')}
                  </button>
                </>
              ) : (
                <div className="authgate-telegram__spinner" aria-hidden="true" />
              )}
            </div>
          ) : syncingAddresses ? (
            <div className="authgate-telegram">
              <div className="authgate-telegram__icon"><Icon name="pin" size={38} color="var(--brand-text)" /></div>
              <h2 className="authgate-telegram__title">{t('savingAddress')}</h2>
              <div className="authgate-telegram__spinner" aria-hidden="true" />
            </div>
          ) : useWidget ? (
            <>
              <TelegramLoginCard onLoggedIn={applyProfile} />
              <button type="button" className="lsi-link-btn lsi-link-btn--muted" style={{ display: 'block', margin: '0 auto' }} onClick={() => setUseWidget(false)}>
                {t('lsi_back_main')}
              </button>
            </>
          ) : (
            <LokmaSignIn reason={reason} onLoggedIn={applyProfile} onOtherMethod={() => setUseWidget(true)} />
          )}
        </div>
      </div>
    </div>
  );
}
