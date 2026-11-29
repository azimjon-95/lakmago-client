import { useEffect, useMemo } from 'react';
import { useOrders } from '@/store/orders';
import { useUser } from '@/store/user';
import { useOrderTracking } from '@/hooks/useOrderTracking';

/*
 * ═══ FAOL BUYURTMANI JONLI SAQLAŞ ═══
 * "Sizniñ buyurtmañiz" nişoni uçun (App darajasida, har sahifada işlaydi):
 *   • ilova oçilganda (yangilash/refresh ham) — serverdan faol buyurtma TIKLANADI;
 *   • soket orqali holat ŏzgarsa — darhol; soket uzilsa ham — davriy sŏrov
 *     (12 s, ilova kŏrinib turganda), ilova qaytganda ham darhol;
 *   • buyurtma yakunlansa/bekor qilinsa — nişon yŏqoladi (server rŏyxati bŏş → tozalanadi).
 */
const POLL_MS = 12_000;

export function useActiveOrderSync() {
  const authStatus = useUser((s) => s.authStatus);
  const loadActive = useOrders((s) => s.loadActive);
  const applyBackendStatus = useOrders((s) => s.applyBackendStatus);
  // Selektor BARQAROR bŏlişi şart: har çaqiruvda yañi massiv qaytarsa zustand çeksiz qayta chizadi.
  // Şuniñ uçun primitiv (vergul bilan birlaştirilgan satr) olinadi va keyin massivga bŏlinadi.
  const idsKey = useOrders((s) => (s.activeOrder?.subOrders || []).map((x) => x.backendId).filter(Boolean).join(','));
  const ids = useMemo(() => (idsKey ? idsKey.split(',') : []), [idsKey]);

  // Ilova oçilganda va hisob tayyor bŏlgaç — tiklaş
  useEffect(() => {
    if (authStatus === 'done') loadActive();
  }, [authStatus, loadActive]);

  // Jonli: soket holatlari
  useOrderTracking(ids, (backendId, status) => {
    applyBackendStatus(backendId, status);
    // Yakunlangan/bekor — serverdan tasdiqlab nişonni tozalaymiz
    if (status === 'delivered' || status === 'cancelled') loadActive();
  });

  // Davriy sŏrov (faqat faol buyurtma bor va ilova kŏrinib turganda) + qaytganda darhol
  const hasActive = ids.length > 0;
  useEffect(() => {
    if (authStatus !== 'done' || !hasActive) return undefined;
    const tick = () => { if (!document.hidden) loadActive(); };
    const timer = setInterval(tick, POLL_MS);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick); };
  }, [authStatus, hasActive, loadActive]);
}
