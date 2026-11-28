import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '@/api';
import { tapHaptic } from '@/lib/tapHaptic';
import { PromoBanner } from './PromoBanner';
import { markSeen } from './promoSeen';
import { formatOf, usePromoStore } from './promoStore';
import './PromoModals.css';

/*
 * ═══ SAHIFA ICHIDAGI REKLAMA (inline) ═══
 * Modal emas: bosh sahifa tarkibida turadi, hech narsani to'smaydi. Ko'ringanda ("ko'rildi") bir marta sanaladi.
 * Yopish (X) — serverda "yopildi" deb yoziladi va shu sessiyada qaytmaydi.
 */
export function PromoInline() {
  const navigate = useNavigate();
  const list = usePromoStore((s) => s.list);
  const hidden = usePromoStore((s) => s.hidden);
  const promo = list?.find((p) => formatOf(p) === 'inline' && !hidden[p.id]) || null;
  const ref = useRef(null);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    if (!promo || !ref.current) return undefined;
    const st = usePromoStore.getState();
    if (st.counted[promo.id]) return undefined;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      usePromoStore.getState().count(promo.id);
      markSeen(promo);
      api.trackPromoModal?.(promo.id, 'shown')?.catch?.(() => {});
    }, { threshold: 0.6 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [promo]);

  if (!promo || gone) return null;
  const open = () => {
    const link = promo.link || promo.buttons?.[0]?.link;
    if (!link) return;
    api.trackPromoModal?.(promo.id, 'click')?.catch?.(() => {});
    if (link.startsWith('/')) navigate(link);
    else if (window.Telegram?.WebApp?.openLink) window.Telegram.WebApp.openLink(link);
    else window.open(link, '_blank', 'noopener');
  };
  return (
    <div ref={ref} className="pmi" data-testid="promo-inline">
      <PromoBanner
        promo={promo} variant="inline" onAction={open}
        onClose={promo.showClose !== false ? () => {
          tapHaptic();
          api.trackPromoModal?.(promo.id, 'dismiss')?.catch?.(() => {});
          usePromoStore.getState().hide(promo.id); setGone(true);
        } : undefined}
      />
    </div>
  );
}
