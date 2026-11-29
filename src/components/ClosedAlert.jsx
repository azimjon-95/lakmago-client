import { useEffect } from 'react';
import { Icon } from '@/components/Icon';
import { lockScroll, unlockScroll } from '@/lib/scrollLock';
import { useModalBackClose } from '@/hooks/useModalBackClose';
import './ClosedAlert.css';

/**
 * "Restoran yopiq" ogohlantirishi.
 * Yopiq muassasadan buyurtma berişga urinilganda chiqadi.
 */
export function ClosedAlert({ info, onClose }) {
  useModalBackClose(Boolean(info), onClose);

  // Orqa fon scroll bŏlmasin — FAQAT modal oçiq bŏlganda.
  // Avval info bŏlmasa ham işlab, sahifani qotirib qŏyardi.
  useEffect(() => {
    if (!info) return undefined;
    lockScroll();
    return () => {
      unlockScroll();
    };
  }, [info]);

  if (!info) return null;

  // Lokma admini qŏlda yopgan: jadval/soat yŏq, faqat holat + qisqa sabab
  const manual = info.manualClosed === true;

  return (
    <div className="closed-alert" onClick={onClose}>
      <div className="closed-alert__box" onClick={(e) => e.stopPropagation()}>
        <div className="closed-alert__icon">
          <Icon name={info.offToday && !manual ? 'calendar' : 'clock'} size={28} color="var(--danger)" />
        </div>

        <h3 className="closed-alert__title">
          {info.offToday && !manual
            ? (info.name ? `${info.name} bugun işlamaydi` : 'Restoran bugun işlamaydi')
            : (info.name ? `${info.name} hozir yopiq` : 'Restoran hozir yopiq')}
        </h3>

        <p className="closed-alert__text">
          {manual
            ? (info.closedReason || 'Hozirça buyurtma va bron qabul qilinmaydi.')
            : info.offToday
            ? 'Bugun restoranniñ dam oliş kuni. Iş kunida buyurtma berişiñiz mumkin.'
            : 'Iş vaqti boşlañaç buyurtma berişiñiz mumkin.'}
        </p>

        <div className="closed-alert__chips">
          {!manual && info.hoursLabel && (
            <div className="closed-alert__hours">
              <Icon name="clock" size={14} color="var(--muted)" />
              <span>Iş vaqti: {info.hoursLabel}</span>
            </div>
          )}
          {!manual && info.daysLabel && (
            <div className="closed-alert__hours">
              <Icon name="calendar" size={14} color="var(--muted)" />
              <span>Iş kunlari: {info.daysLabel}</span>
            </div>
          )}
          {!manual && info.offDaysLabel && (
            <div className="closed-alert__hours closed-alert__hours--off">
              <Icon name="calendar" size={14} color="var(--danger)" />
              <span>Dam oliş: {info.offDaysLabel}</span>
            </div>
          )}
        </div>

        {!manual && info.nextOpen && (
          <div className="closed-alert__next">{info.nextOpen}</div>
        )}

        <button onClick={onClose} className="closed-alert__btn">
          Tuşunarli
        </button>
      </div>
    </div>
  );
}
