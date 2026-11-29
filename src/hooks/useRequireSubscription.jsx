import { useCallback, useRef, useState } from 'react';
import { SubscriptionGateModal } from '@/components/AuthGate/SubscriptionGateModal';
import { Capacitor } from '@capacitor/core';

// Haqiqiy iOS ilovasi (Capacitor native, platform=ios). Brauzer, Android, Telegram Mini App — false.
const isIosNativeApp = () => { try { return Capacitor.getPlatform() === 'ios' && Capacitor.isNativePlatform(); } catch { return false; } };

/**
 * Order/booking submit vaqtida "kanal obunasi kerakmi" tekşiruvini
 * va kerak bŏlsa SubscriptionGateModal'ni boşqaradigan hook.
 *
 * MUHIM: bu hook /referral/subscription orqali tekşiradi — bu
 * endpoint AUTH TALAB QILADI. Şuniñ uçun çaqiruvçi (CartPage/
 * ReservationPage) buni ensureAuth()DAN KEYIN çaqirişi kerak:
 *
 *   const authed = await ensureAuth();
 *   if (!authed) return;
 *   const subscribed = await ensureSubscription();
 *   if (!subscribed) return;
 *   // ... davom etadi
 *
 * @returns {{ ensureSubscription: () => Promise<boolean>, SubscriptionGate: JSX.Element }}
 */
export function useRequireSubscription() {
  const [open, setOpen] = useState(false);
  const resolverRef = useRef(null);
  const sharedPromiseRef = useRef(null);

  const ensureSubscription = useCallback(() => {
    /*
     * iOS ilovasida (App Store) Telegram kanaliga obuna TALAB QILINMAYDI: Apple orqali kirgan mijozniñ Telegram'i yŏq,
     * Telegram orqali kirganlarni ham kanalga majburlaş ilova içida kerak emas — buyurtma tŏxtamaydi.
     * Veb/Telegram Mini App/Android'da xulq ŏzgarmagan.
     */
    if (isIosNativeApp()) return Promise.resolve(true);
    if (sharedPromiseRef.current) return sharedPromiseRef.current;

    /*
     * Modal ŏzi oçilgandan keyin api.getSubscription()ni
     * tekşiradi — agar obuna talab qilinmasa yoki allaqaçon
     * obuna bŏlsa, modal HEÇ NARSA kŏrsatmasdan darhol
     * onSuccess() çaqiradi (SubscriptionGateModal.jsx'dagi
     * useEffect). Şuniñ uçun bu yerda oldindan tekşiriş
     * şart emas — har doim "sŏraymiz", kŏpçilik holatda
     * (obuna kerak bŏlmasa) modal kŏzga kŏrinmaydi ham.
     */
    const promise = new Promise((resolve) => {
      resolverRef.current = resolve;
      setOpen(true);
    }).finally(() => {
      sharedPromiseRef.current = null;
    });

    sharedPromiseRef.current = promise;
    return promise;
  }, []);

  const handleSuccess = useCallback(() => {
    setOpen(false);
    resolverRef.current?.(true);
    resolverRef.current = null;
  }, []);

  const handleClose = useCallback(() => {
    setOpen(false);
    resolverRef.current?.(false);
    resolverRef.current = null;
  }, []);

  const SubscriptionGate = (
    <SubscriptionGateModal open={open} onSuccess={handleSuccess} onClose={handleClose} />
  );

  return { ensureSubscription, SubscriptionGate };
}
