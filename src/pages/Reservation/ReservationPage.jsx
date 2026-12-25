import { useMemo, useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Icon } from '@/components/Icon';
import { haptic, hasTelegramBack } from '@/lib/telegram';
import { useT } from '@/i18n';
import { api } from '@/api';
import { useUI } from '@/store/ui';
import { useUser } from '@/store/user';
import { formatSomShort, formatUzDate, uzWeekday } from '@/lib/utils';
import { useRestaurant } from '@/hooks/queries';
import { buildSlots, keepOrReset } from '@/lib/reservationSlots';
import { tashkentTodayAsLocalDate } from '@/lib/tashkentTime';
import { TimePicker } from './TimePicker';
import { PreOrderScreen } from './PreOrderScreen';
import { RestaurantLocationMap } from './RestaurantLocationMap';
import { setPendingIntent, clearPendingIntent } from '@/lib/pendingIntent';
import { useRequireAuth } from '@/hooks/useRequireAuth';
import { useRequireSubscription } from '@/hooks/useRequireSubscription';
import './Reservation.css';

// Telefon raqamni chiroyli formatlash: +998 90 123 45 67
function formatPhone(v) {
  const digits = String(v).replace(/\D/g, '').slice(0, 12);
  if (!digits) return '';
  let out = '+';
  if (digits.length <= 3) return out + digits;
  out += digits.slice(0, 3);
  if (digits.length > 3) out += ' ' + digits.slice(3, 5);
  if (digits.length > 5) out += ' ' + digits.slice(5, 8);
  if (digits.length > 8) out += ' ' + digits.slice(8, 10);
  if (digits.length > 10) out += ' ' + digits.slice(10, 12);
  return out;
}


function nextDays(count, todayLabel) {
  const out = [];
  // Toshkent "bugun"idan boshlanadi — qurilma vaqt mintaqasidan
  // qat'i nazar (masalan Moskvadan kirgan foydalanuvchi uchun
  // ham "Bugun" tugmasi Toshkent kalendariga mos bo'lishi kerak)
  const base = tashkentTodayAsLocalDate();
  for (let i = 0; i < count; i++) {
    const d = new Date(base);
    d.setDate(d.getDate() + i);
    out.push({ date: d, label: i === 0 ? todayLabel : uzWeekday(d) });
  }
  return out;
}

export function ReservationPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const t = useT();
  const { data: restaurant } = useRestaurant(id);
  const { ensureAuth, AuthGate } = useRequireAuth();
  const { ensureSubscription, SubscriptionGate } = useRequireSubscription();

  const days = useMemo(() => nextDays(7, 'Bugun'), []);
  const [dayIdx, setDayIdx] = useState(0);
  const [time, setTime] = useState(null);
  const [timeOpen, setTimeOpen] = useState(false);
  const [guests, setGuests] = useState(4);
  // Profildagi ma'lumot bilan avtomatik to'ldiriladi (qayta yozish shart emas)
  const user = useUser((st) => st.user);
  const [name, setName] = useState(() =>
    [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim());
  const [phone, setPhone] = useState(() => user?.phone || '');
  const [step, setStep] = useState('form');
  const [preOrderDishes, setPreOrderDishes] = useState([]);
  // Tasdiqlash oynasidagi izoh va tanlangan taomlar — formaga qaytib-kelganda yo'qolmasin
  const [note, setNote] = useState('');
  const selectionsRef = useRef({});
  // Telegram / Android orqaga: taom tanlash qadamidan sahifadan chiqmay, formaga qaytadi
  const backToFormRef = useRef(null);
  backToFormRef.current = () => setStep('form');
  useEffect(() => (step === 'preorder' ? useUI.getState().pushModal(backToFormRef) : undefined), [step]);

  const selectedDate = days[dayIdx].date;

  // Bo'sh vaqtlar restoran ish vaqtidan hosil qilinadi.
  // Sana o'zgarsa qayta hisoblanadi — bugungi kunda o'tib
  // ketgan vaqtlar chiqmaydi.
  const slots = useMemo(
    () => buildSlots(restaurant, selectedDate),
    [restaurant, selectedDate],
  );

  // Tanlangan vaqt yangi ro'yxatda bo'lmasa — eng yaqiniga o'tadi
  useEffect(() => {
    setTime((prev) => keepOrReset(prev, slots));
  }, [slots]);
  const dateLabel = formatUzDate(selectedDate);
  // Tekshiruv: ism kamida 2 harf, telefon kamida 9 raqam
  const phoneDigits = phone.replace(/\D/g, '');
  const valid = Boolean(time) && name.trim().length >= 2 && phoneDigits.length >= 9;

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const submittingRef = useRef(false);
  // Lokma admini qo'lda yopgan restoranda bron qabul qilinmaydi (server ham rad etadi)
  const manualClosed = restaurant?.manualClosed === true;
  const closedReason = String(restaurant?.closedReason || '').trim();

  // Bronni serverga saqlaydi — restoran shu orqali ko'radi,
  // mijozga bot orqali eslatma keladi.
  async function finishReservation(chosen, noteText = '') {
    if (submittingRef.current || manualClosed) return;

    /*
     * PHASE 3: auth/obuna faqat SHU YERDA tekshiriladi — ism/telefon
     * FORM MAYDONLARI (yuqorida, "name"/"phone") allaqachon har
     * bron uchun alohida so'raladi (mijoz boshqa odam uchun bron
     * qilishi mumkin, shuning uchun bu ataylab profilga
     * bog'lanmagan — o'zgartirilmadi).
     *
     * MUHIM: bu tekshiruv submittingRef qulflanishidan OLDIN —
     * aks holda foydalanuvchi auth/obuna modalini bekor qilsa,
     * submittingRef abadiy "true" holida qolib, qayta urinib
     * bo'lmas edi (finally blokigacha yetib bormaydi).
     */
    setPendingIntent({ type: 'booking', returnPath: `/restaurant/${id}/reserve` });

    const authed = await ensureAuth();
    if (!authed) { clearPendingIntent(); return; }

    const subscribed = await ensureSubscription();
    if (!subscribed) { clearPendingIntent(); return; }

    submittingRef.current = true;
    setSaving(true);
    setSaveError(null);

    // Sana YYYY-MM-DD formatida (server shuni kutadi)
    const d = selectedDate;
    const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    try {
      await api.createReservation({
        restaurantId: id,
        restaurantName: restaurant?.name || 'Restoran',
        date: dateStr,
        time,
        guests,
        name: name.trim(),
        phone: phone.trim(),
        // Oldindan tanlangan taomlar izohga yoziladi
        // Oldindan tanlangan taomlar — nom va soni bilan
        preOrder: chosen
          .filter((c) => c.dish)
          .map((c) => ({
            dishId: c.dish.id || c.dish._id,
            name: c.dish.name,
            quantity: c.qty || 1,
            price: c.dish.price || 0,
          })),
        // Restoranga, restoran botiga va admin guruhiga boradigan qo'shimcha tavsif
        note: String(noteText || '').trim(),
      });
      clearPendingIntent();
      setPreOrderDishes(chosen);
      setStep('done');
    } catch (e) {
      setSaveError(e.message || 'Bron saqlanmadi');
      submittingRef.current = false;
    } finally {
      setSaving(false);
    }
  }

  if (step === 'preorder' && restaurant) {
    return (
      <>
        <PreOrderScreen
          restaurant={restaurant}
          reservationInfo={{ dateLabel, time, guests }}
          onCancelAll={() => { haptic(); navigate(-1); }}
          onConfirm={(chosen, noteText) => finishReservation(chosen, noteText)}
          contact={{ name: name.trim(), phone: phone.trim() }}
          note={note}
          onNoteChange={setNote}
          initialSelections={selectionsRef.current}
          onSelectionsChange={(next) => { selectionsRef.current = next; }}
          saving={saving}
          saveError={saveError}
          onBack={() => setStep('form')}
          t={t}
        />
        {AuthGate}
        {SubscriptionGate}
      </>
    );
  }

  if (step === 'done') {
    return (
      <div className="app-shell resv-done">
        <div className="resv-done__icon"><Icon name="calendarPlus" size={32} color="var(--brand)" /></div>
        <div className="resv-done__title">{t('reservationSent')}</div>
        <p className="resv-done__text">
          {restaurant?.name} · {dateLabel}, {time}, {guests} {t('guests').toLowerCase()}.
        </p>
        {preOrderDishes.length > 0 && (
          <div className="resv-done__preorder">
            <div className="resv-done__preorder-title">OLDINDAN TANLANGAN TAOMLAR</div>
            {preOrderDishes.map((d) => (
              <div key={d.dish.id} className="resv-done__preorder-row">
                <span>{d.dish.name} ×{d.qty}</span>
                <span>{formatSomShort(d.dish.price * d.qty)}</span>
              </div>
            ))}
          </div>
        )}
        <button onClick={() => navigate('/')} className="btn-primary" style={{ marginTop: 24 }}>{t('navHome')}</button>
      </div>
    );
  }

  return (
    <div className="app-shell reservation">
      <header className="page-header">
        {/* replace: true — tarix stekiga yangi yozuv qo'shmaydi.
            Aks holda Restoran<->Bron orasida bir necha marta
            o'tilsa, stek o'sib ketib, boshqa sahifalardagi
            "orqaga" tugmalari kutilmagan joyga olib borardi. */}
        {!hasTelegramBack() && (
          <button onClick={() => navigate(`/restaurant/${id}`, { replace: true })} aria-label={t('back')}>
            <Icon name="arrowLeft" size={22} color="var(--ink)" />
          </button>
        )}
        <h1>{t('reserveTable')}</h1>
      </header>

      <div className="resv-body">
        {restaurant && (
          <div className="resv-restaurant">
            <div className="resv-restaurant__icon" style={{ background: restaurant.tint }}>
              <Icon name={restaurant.icon} size={26} color="var(--brand)" />
            </div>
            <div>
              <div className="resv-restaurant__name">{restaurant.name}</div>
              <div className="resv-restaurant__meta">
                <Icon name="star" size={12} color="var(--brand)" /> {restaurant.rating.toFixed(1)} · Toshkent
              </div>
            </div>
          </div>
        )}

        <div className="resv-label">{t('date')}</div>
        <div className="resv-days no-scrollbar">
          {days.map((d, i) => (
            <button key={i} onClick={() => setDayIdx(i)} className={`resv-day ${i === dayIdx ? 'is-active' : ''}`}>
              <div className="resv-day__label">{d.label}</div>
              <div className="resv-day__num">{d.date.getDate()}</div>
            </button>
          ))}
        </div>

        <div className="resv-label">{t('time')}</div>
        <TimePicker
          value={time}
          slots={slots}
          onChange={setTime}
          open={timeOpen}
          onOpen={() => setTimeOpen(true)}
          onClose={() => setTimeOpen(false)}
        />

        <div className="resv-label">{t('guests')}</div>
        <div className="resv-guests">
          <span className="resv-guests__label"><Icon name="users" size={16} color="var(--muted)" /> {t('guests')}</span>
          <div className="qty-control">
            <button onClick={() => setGuests((g) => Math.max(1, g - 1))} className="qty-btn qty-btn--minus" aria-label="−">
              <Icon name="minus" size={16} color="var(--muted)" />
            </button>
            <span className="qty-value">{guests}</span>
            <button onClick={() => setGuests((g) => g + 1)} className="qty-btn qty-btn--plus" aria-label="+">
              <Icon name="plus" size={16} color="var(--brand-text)" />
            </button>
          </div>
        </div>

        {/* Aloqa ma'lumotlari — restoran siz bilan bog'lanishi uchun */}
        <div className="resv-field">
          <label className="resv-field__label">{t('fullNameLabel')}</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('namePlaceholderExample')}
            autoComplete="name"
            className="input-field resv-input"
          />
        </div>

        <div className="resv-field">
          <label className="resv-field__label">{t('phoneNumberLabel')}</label>
          <input
            value={phone}
            onChange={(e) => setPhone(formatPhone(e.target.value))}
            placeholder="+998 90 123 45 67"
            inputMode="tel"
            autoComplete="tel"
            className="input-field resv-input"
          />
          <p className="resv-field__hint">{t('reservationPhoneHint')}</p>
        </div>

        <RestaurantLocationMap restaurant={restaurant} />

        {manualClosed && (
          <div className="resv-closed" role="alert" data-testid="resv-closed">
            <Icon name="clock" size={16} color="var(--danger)" />
            <span>
              {restaurant.name} hozir yopiq — bron qabul qilinmaydi
              {closedReason && <> · {closedReason}</>}
            </span>
          </div>
        )}

        <button onClick={() => { haptic(); setStep('preorder'); }} disabled={!valid || manualClosed} className="btn-primary btn-block">
          {t('confirmReservation')}{time ? ` · ${dateLabel}, ${time}` : ''}
        </button>
      </div>
    </div>
  );
}
