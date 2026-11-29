import { useEffect, useRef, useCallback, useState } from 'react';
import { Icon } from '@/components/Icon';
import { haptic } from '@/lib/telegram';
import { useT } from '@/i18n';

const ITEM_H = 44;

/**
 * Vaqt tanlagiç — aylanuvçi baraban (wheel).
 *
 * Faqat MAVJUD vaqtlar (`slots`) rŏyxatga kiradi — soat va
 * daqiqa alohida ğildirak qilinmadi, çunki şunda mijoz
 * band bŏlmagan (masalan restoran yopilgandan keyiñi)
 * kombinatsiyani tanlab qŏyişi mumkin edi.
 *
 * Amalga oşiriş: native CSS scroll-snap — yañi kutubxona
 * qŏshilmadi. Scroll tŏxtaganda markazdagi elementni topib,
 * şuni tanlañan deb belgilaydi; uzoqlaşgan qatorlar xiraroq
 * va kiçikroq kŏrinadi (haqiqiy baraban taassuroti).
 */
export function TimePicker({ value, slots, onChange, open, onOpen, onClose }) {
  const t = useT();
  const scrollerRef = useRef(null);
  const settleTimer = useRef(null);
  const [centerIdx, setCenterIdx] = useState(() => Math.max(0, slots.indexOf(value)));

  const empty = slots.length === 0;

  // Markazdagi qatorni hisoblaş va vizual effektni yañilaş
  const applyLook = useCallback(() => {
    const sc = scrollerRef.current;
    if (!sc) return null;
    const idx = Math.round(sc.scrollTop / ITEM_H);
    const clamped = Math.max(0, Math.min(slots.length - 1, idx));

    [...sc.children].forEach((el) => {
      if (!el.dataset.idx) return;
      const d = Math.abs(Number(el.dataset.idx) - clamped);
      el.style.opacity = d === 0 ? '1' : d === 1 ? '0.45' : '0.2';
      el.style.transform = `scale(${d === 0 ? 1 : 0.86})`;
    });
    return clamped;
  }, [slots.length]);

  // Scroll paytida jonli çiziş, tŏxtaganda tanlovni belgilaş
  const onScroll = useCallback(() => {
    applyLook();
    if (settleTimer.current) clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => {
      const idx = applyLook();
      if (idx === null) return;
      setCenterIdx(idx);
      const s = slots[idx];
      if (s && s !== value) { haptic(); onChange(s); }
    }, 120);
  }, [applyLook, slots, value, onChange]);

  // Oyna oçilganda — tanlañan vaqtga tŏğridan-tŏğri suriladi
  useEffect(() => {
    if (!open || !scrollerRef.current) return;
    const idx = Math.max(0, slots.indexOf(value));
    scrollerRef.current.scrollTop = idx * ITEM_H;
    setCenterIdx(idx);
    // Bir kadr kutib effektni çizamiz — DOM joylaşgan bŏlsin
    requestAnimationFrame(applyLook);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => () => { if (settleTimer.current) clearTimeout(settleTimer.current); }, []);

  const tapItem = (idx) => {
    haptic();
    scrollerRef.current?.scrollTo({ top: idx * ITEM_H, behavior: 'smooth' });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => { if (!empty) { haptic(); onOpen(); } }}
        disabled={empty}
        className={`resv-timefield ${empty ? 'is-empty' : ''}`}
      >
        <span className="resv-timefield__left">
          <Icon name="clock" size={17} color="var(--muted)" />
          <span className="resv-timefield__value">
            {empty ? t('noAvailableTimeToday') : value}
          </span>
        </span>
        {!empty && <Icon name="chevronDown" size={17} color="var(--muted)" />}
      </button>

      {open && (
        <div className="resv-sheet" onClick={onClose}>
          <div className="resv-sheet__box" onClick={(e) => e.stopPropagation()}>
            <div className="resv-sheet__grip" />
            <div className="resv-sheet__head">
              <span>{t('selectTime')}</span>
              <button onClick={onClose} aria-label={t('close')}>
                <Icon name="x" size={18} color="var(--muted)" />
              </button>
            </div>

            <div className="resv-wheel-wrap">
              {/* Markazni kŏrsatuvçi ramka — ğildirakniñ ŏzi emas,
                  fon qatlamida, bosilmaydi */}
              <div className="resv-wheel__frame" />

              <div ref={scrollerRef} onScroll={onScroll} className="resv-wheel">
                <div className="resv-wheel__pad" />
                {slots.map((s, i) => (
                  <div
                    key={s}
                    data-idx={i}
                    onClick={() => tapItem(i)}
                    className="resv-wheel__item"
                    style={i === centerIdx ? { color: 'var(--brand-100)' } : undefined}
                  >
                    {s}
                  </div>
                ))}
                <div className="resv-wheel__pad" />
              </div>
            </div>

            <div className="resv-sheet__footer">
              <button
                onClick={() => { haptic(); onClose(); }}
                className="btn-primary btn-block"
              >
                {t('select')} · {slots[centerIdx] ?? value}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
