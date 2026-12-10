import { syncPhoneToServer, syncNameToServer } from '@/lib/syncPhone';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '@/components/Icon';
import { BottomNav } from '@/components/BottomNav';
import { PushToggle } from '@/components/PromoPush/PushToggle';
import { LangSwitch } from '@/components/LangSwitch/LangSwitch';
import { useUser } from '@/store/user';
import { useT } from '@/i18n';
import { api } from '@/api';
import { getTelegram, haptic } from '@/lib/telegram';
import { useRequireAuth } from '@/hooks/useRequireAuth';
import { GuestHero } from '@/components/AuthGate/LokmaSignIn';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useCapabilities } from '@/lib/capabilities';
import { signOut } from '@/lib/session';
import { BonusWalletCard } from '@/components/BonusWallet/BonusWalletCard';
import './Profile.css';

// Hozircha yashirin (egasi qarori, 2026-11-27). Qaytarish uchun true qiling. Eslatma: App Store 5.1.1(v) hisob o'chirishni talab qiladi.
const SHOW_ACCOUNT_DELETE = false;

export function ProfilePage() {
  const navigate = useNavigate();
  const favCount = useUser((st) =>
    (st.user.favorites?.restaurants?.length || 0) + (st.user.favorites?.dishes?.length || 0));

  const t = useT();
  const user = useUser((s) => s.user);
  const updateUser = useUser((s) => s.updateUser);
  const addAddress = useUser((s) => s.addAddress);
  const removeAddress = useUser((s) => s.removeAddress);
  const setDefaultAddress = useUser((s) => s.setDefaultAddress);

  /*
   * MEHMON (hali ro'yxatdan o'tmagan): Profil'ga kirganda kirish oynasi O'ZI ochiladi (sessiyada BIR marta —
   * yopib qo'ysa qayta bezovta qilinmaydi), sahifada esa "Profilingizni yarating" kartochkasi turadi.
   * authStatus 'failed' = tokeni yo'q mehmon (App.jsx); Telegram ichida bu holat deyarli uchramaydi.
   */
  const { ensureAuth, AuthGate } = useRequireAuth();
  const isGuest = useUser((s) => s.authStatus) === 'failed';
  useEffect(() => {
    if (!isGuest) return undefined;
    try { if (sessionStorage.getItem('lokma_profile_auth_prompt') === '1') return undefined; } catch { /* maxfiy rejim */ }
    const id = setTimeout(() => {
      try { sessionStorage.setItem('lokma_profile_auth_prompt', '1'); } catch { /* */ }
      ensureAuth({ reason: 'profile' });
    }, 500); // sahifa avval chizilsin
    return () => clearTimeout(id);
  }, [isGuest, ensureAuth]);

  const [editingField, setEditingField] = useState(null);
  const [firstName, setFirstName] = useState(user.firstName);
  const [lastName, setLastName] = useState(user.lastName);
  const [phone, setPhone] = useState(user.phone ?? '');
  const [showAddAddress, setShowAddAddress] = useState(false);
  const [addrTitle, setAddrTitle] = useState('Uy');
  const [addrText, setAddrText] = useState('');

  /*
   * HISOB: chiqish (HAMMA mijoz uchun) va hisobni o'chirish (App Store 5.1.1(v)). O'chirish tugmasi FAQAT server
   * `capabilities.accountDeletion` desa ko'rinadi (eski serverda yashirin — haqiqiy mijozlarga ta'sir yo'q).
   */
  const caps = useCapabilities();
  const isAuthed = useUser((s) => s.authStatus) === 'done';
  const [confirm, setConfirm] = useState(null);   // 'logout' | 'delete' | null
  const [busy, setBusy] = useState(false);
  const [accErr, setAccErr] = useState('');
  const closeConfirm = () => { if (!busy) { setConfirm(null); setAccErr(''); } };
  async function doLogout() {
    setBusy(true);
    try { await signOut(); } finally { setBusy(false); setConfirm(null); }
    navigate('/');
  }
  async function doDelete() {
    setBusy(true); setAccErr('');
    try {
      await api.deleteAccount();
      await signOut();
      setConfirm(null);
      navigate('/');
    } catch (e) {
      setAccErr(e?.status === 409 ? t('acc_delete_active') : t('acc_delete_fail'));
    } finally { setBusy(false); }
  }

  function saveName() { updateUser({ firstName, lastName }); syncNameToServer(firstName, lastName); setEditingField(null); }
  // Apple ismni bermagan hisob "Mijoz" bo'lib qoladi — ismni kiritishga undaymiz
  const needsName = !isGuest && user.firstName === 'Mijoz' && !user.lastName;
  function savePhone() { updateUser({ phone }); syncPhoneToServer(phone); setEditingField(null); }
  function handleAddAddress() {
    addAddress({ title: addrTitle, address: addrText });
    setShowAddAddress(false); setAddrTitle('Uy'); setAddrText('');
  }

  return (
    <div className="app-shell profile">

      {isGuest ? (
        <GuestHero onSignIn={() => ensureAuth({ reason: 'profile' })} />
      ) : (
        <>
      {/* Hero — gradient fon, Telegram rasmi */}
        <div className="profile-hero">
          <div className="profile-hero__glow" />
          <div className="profile-hero__avatar">
            {user.photoUrl ? (
              <img
                src={user.photoUrl}
                alt=""
                onError={(e) => { e.currentTarget.style.display = 'none'; }}
              />
            ) : (
              <span>{user.photoInitials}</span>
            )}
          </div>
          <div className="profile-hero__name">
            {user.firstName} {user.lastName}
          </div>
          <div className="profile-hero__id">
            {user.username ? `@${user.username}` : (user.telegramId ? `ID: ${user.telegramId}` : '')}
          </div>
  
          {/* Tez statistika */}
          <div className="profile-hero__stats">
            <div className="profile-stat">
              <span className="profile-stat__value">{user.addresses?.length || 0}</span>
              <span className="profile-stat__label">{t('address')}</span>
            </div>
            <span className="profile-stat__sep" />
            <div className="profile-stat">
              <span className="profile-stat__value">{favCount}</span>
              <span className="profile-stat__label">{t('favorites')}</span>
            </div>
          </div>
        </div>
  
        {/* Do'stlarni taklif qilish (referral) */}
        <ReferralCard />
        {/* Bonus balansi va tarixi — admin yoqmagan va balans 0 bo'lsa ko'rinmaydi */}
        <BonusWalletCard />
        </>
      )}

      {/* Til tanlash */}
      <div className="profile-section">
        <div className="profile-section__label">{t('language')}</div>
        <LangSwitch />
      </div>

      {/* Tez havolalar — bitta guruhda */}
      <div className="profile-section">
        <div className="profile-list">
          <button onClick={() => navigate('/favorites')} className="profile-row">
            <Icon name="heart" size={18} color="var(--brand)" />
            <div className="profile-row__body">
              <div className="profile-row__value">{t('favoritesTitle')}</div>
              <div className="profile-row__label">{t('favoritesHint')}</div>
            </div>
            <Icon name="chevronRight" size={17} color="var(--muted)" />
          </button>

          <button onClick={() => navigate('/my-reservations')} className="profile-row">
            <Icon name="calendarPlus" size={18} color="var(--brand)" />
            <div className="profile-row__body">
              <div className="profile-row__value">{t('myReservations')}</div>
              <div className="profile-row__label">{t('myReservationsHint')}</div>
            </div>
            <Icon name="chevronRight" size={17} color="var(--muted)" />
          </button>

          {/* Taom takliflari push'i — faqat iOS/Android ilovada ko'rinadi */}
          <PushToggle />

          <button onClick={() => navigate('/help')} className="profile-row" data-testid="help-row">
            <Icon name="helpCircle" size={18} color="var(--brand)" />
            <div className="profile-row__body">
              <div className="profile-row__value">{t('helpRowTitle')}</div>
              <div className="profile-row__label">{t('helpRowHint')}</div>
            </div>
            <Icon name="chevronRight" size={17} color="var(--muted)" />
          </button>
        </div>
      </div>

      <div className="profile-section">
        <div className="profile-section__label">{t('settings')}</div>

        <div className="profile-list">
        {editingField === 'name' ? (
          <div className="profile-edit">
            <input value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder={t('firstNamePlaceholder')} className="input-field" style={{ marginBottom: 8 }} />
            <input value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder={t('lastNamePlaceholder')} className="input-field" style={{ marginBottom: 10 }} />
            <div className="profile-edit__actions">
              <button onClick={() => setEditingField(null)} className="btn-secondary" style={{ flex: 1 }}>{t('cancel')}</button>
              <button onClick={saveName} className="btn-primary" style={{ flex: 1.5 }}>{t('save')}</button>
            </div>
          </div>
        ) : (
          <button onClick={() => { setFirstName(user.firstName); setLastName(user.lastName); setEditingField('name'); }} className="profile-row">
            <Icon name="edit" size={18} color="var(--muted)" />
            <div className="profile-row__body">
              <div className="profile-row__value">{user.firstName} {user.lastName}</div>
              <div className="profile-row__label" style={needsName ? { color: 'var(--brand)', fontWeight: 700 } : undefined}>{needsName ? t('profileNameHint') : t('profile')}</div>
            </div>
            <Icon name="chevronRight" size={18} color="var(--muted)" />
          </button>
        )}

        {editingField === 'phone' ? (
          <div className="profile-edit">
            <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" className="input-field" style={{ marginBottom: 10 }} />
            <div className="profile-edit__actions">
              <button onClick={() => setEditingField(null)} className="btn-secondary" style={{ flex: 1 }}>{t('cancel')}</button>
              <button onClick={savePhone} className="btn-primary" style={{ flex: 1.5 }}>{t('save')}</button>
            </div>
          </div>
        ) : (
          <button onClick={() => { setPhone(user.phone || ''); setEditingField('phone'); }} className={`profile-row ${user.phone ? '' : 'profile-row--required'}`}>
            <Icon name="phone" size={18} color={user.phone ? 'var(--muted)' : 'var(--brand)'} />
            <div className="profile-row__body">
              <div className={`profile-row__value ${user.phone ? '' : 'profile-row__value--accent'}`}>{user.phone || t('empty')}</div>
              <div className="profile-row__label">{t('phoneLabel')}</div>
            </div>
            <Icon name="chevronRight" size={17} color="var(--muted)" />
          </button>
        )}
        </div>
      </div>

      {/* Manzillar */}
      <div className="profile-section">
        <div className="profile-section__label">{t('myAddresses')}</div>
        <div className="profile-list">
          {user.addresses.length === 0 && <div className="profile-addresses__empty">{t('empty')}</div>}
          {user.addresses.map((a) => (
            <div key={a.id} className={`profile-address ${a.id === user.defaultAddressId ? 'is-default' : ''}`}>
              <Icon name="pin" size={18} color={a.id === user.defaultAddressId ? 'var(--brand)' : 'var(--muted)'} />
              <div className="profile-address__body">
                <div className="profile-address__title">
                  {a.title}
                  {a.id === user.defaultAddressId && <span className="profile-address__badge">✓</span>}
                </div>
                <div className="profile-address__text">{a.address}</div>
              </div>
              {a.id !== user.defaultAddressId && (
                <button onClick={() => setDefaultAddress(a.id)} className="profile-address__set">{t('save')}</button>
              )}
              <button onClick={() => removeAddress(a.id)} aria-label={t('close')}><Icon name="trash" size={16} color="var(--danger)" /></button>
            </div>
          ))}
        </div>

        {showAddAddress ? (
          <div className="profile-edit" style={{ marginTop: 10 }}>
            <div className="profile-addr-types">
              {['Uy', 'Ish', 'Boshqa'].map((tp) => (
                <button key={tp} onClick={() => setAddrTitle(tp)} className={`profile-addr-type ${addrTitle === tp ? 'is-active' : ''}`}>{tp}</button>
              ))}
            </div>
            <input value={addrText} onChange={(e) => setAddrText(e.target.value)} placeholder="Ko'cha, uy, xonadon" autoFocus className="input-field" style={{ marginBottom: 10 }} />
            <div className="profile-edit__actions">
              <button onClick={() => setShowAddAddress(false)} className="btn-secondary" style={{ flex: 1 }}>{t('cancel')}</button>
              <button onClick={handleAddAddress} disabled={addrText.trim().length < 5} className="btn-primary" style={{ flex: 1.5 }}>{t('add')}</button>
            </div>
          </div>
        ) : (
          <button onClick={() => setShowAddAddress(true)} className="profile-add-address">
            <Icon name="plus" size={16} color="var(--muted)" /> {t('add')}
          </button>
        )}
      </div>

      {isAuthed && (
        <div className="profile-section">
          <div className="profile-section__label">{t('acc_title')}</div>
          <div className="profile-list">
            <button type="button" onClick={() => setConfirm('logout')} className="profile-row" data-testid="logout-row">
              <Icon name="logout" size={18} color="var(--brand)" />
              <div className="profile-row__body"><div className="profile-row__value">{t('logout')}</div></div>
              <Icon name="chevronRight" size={17} color="var(--muted)" />
            </button>
            {SHOW_ACCOUNT_DELETE && caps.accountDeletion && (
              <button type="button" onClick={() => setConfirm('delete')} className="profile-row" data-testid="delete-row">
                <Icon name="trash" size={18} color="#DC2626" />
                <div className="profile-row__body">
                  <div className="profile-row__value" style={{ color: '#DC2626' }}>{t('acc_delete')}</div>
                  <div className="profile-row__label">{t('acc_delete_hint')}</div>
                </div>
                <Icon name="chevronRight" size={17} color="var(--muted)" />
              </button>
            )}
          </div>
        </div>
      )}

      {confirm === 'logout' && (
        <ConfirmDialog title={t('acc_logout_title')} body={t('acc_logout_sub')} confirmLabel={t('logout')} cancelLabel={t('cancel')}
          busy={busy} onConfirm={doLogout} onCancel={closeConfirm} />
      )}
      {confirm === 'delete' && (
        <ConfirmDialog danger title={t('acc_delete_title')} body={t('acc_delete_body')} confirmLabel={t('acc_delete_yes')} cancelLabel={t('cancel')}
          busy={busy} error={accErr} onConfirm={doDelete} onCancel={closeConfirm} />
      )}

      <div style={{ flex: 1 }} />

      {/* Maxfiylik siyosati — kichik, sahifa oxirida (hamma uchun, mehmon ham) */}
      <button type="button" className="profile-legal" onClick={() => navigate('/privacy')} data-testid="privacy-row">
        <Icon name="shieldCheck" size={14} color="currentColor" /> {t('privacyRowTitle')}
      </button>

      <BottomNav />
      {AuthGate}
    </div>
  );
}

// Do'stlarni taklif qilish kartasi — havola, do'stlar soni, bonus balans
function ReferralCard() {
  const t = useT();
  const [info, setInfo] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api.getReferralInfo().then(setInfo).catch(() => {});
  }, []);

  const share = () => {
    haptic();
    if (!info?.referralLink) return;
    const text = t('referralShareText');
    const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(info.referralLink)}&text=${encodeURIComponent(text)}`;
    const tg = getTelegram();
    if (tg?.openTelegramLink) tg.openTelegramLink(shareUrl);
    else window.open(shareUrl, '_blank');
  };

  const copy = async () => {
    haptic();
    if (!info?.referralLink) return;
    try {
      await navigator.clipboard.writeText(info.referralLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* ignore */ }
  };

  const som = (n) => (n ?? 0).toLocaleString('ru-RU').replace(/,/g, ' ');

  // Admin panelda o'chirilgan bo'lsa karta ko'rsatilmaydi
  if (info && info.enabled === false) return null;

  return (
    <div className="referral-card">
      <div className="referral-card__head">
        <div className="referral-card__title">
          <Icon name="users" size={18} color="var(--brand)" /> {t('referralTitle')}
        </div>
        {info?.reward > 0 && (
          <div className="referral-card__badge">+{som(info.reward)} {t('ball')}</div>
        )}
      </div>

      <p className="referral-card__desc">
        {t('referralDesc')}
      </p>

      {/* Statistika */}
      <div className="referral-card__stats">
        <div className="referral-stat">
          <div className="referral-stat__value">{info?.referralCount ?? 0}</div>
          <div className="referral-stat__label">{t('referralInvited')}</div>
        </div>
        <div className="referral-stat">
          {/*
            `referralPoints` — YANGI maydon, `bonusBalance` EMAS.
            Taklif mukofoti endi ball (pul emas) va alohida
            maydonda saqlanadi — bonusBalance buyurtmada
            ishlatiladigan HAQIQIY pul, ular aralashmasligi kerak
            (server: models/User.js, services/referral.js).
          */}
          <div className="referral-stat__value">{som(info?.referralPoints)}</div>
          <div className="referral-stat__label">{t('referralBonusLabel')}</div>
        </div>
      </div>

      {/* Amallar */}
      <div className="referral-card__actions">
        <button onClick={share} className="referral-card__share">
          <Icon name="send" size={16} color="var(--brand-text)" /> {t('referralShareBtn')}
        </button>
        <button onClick={copy} className="referral-card__copy">
          <Icon name={copied ? 'check' : 'copy'} size={16} color="var(--ink)" />
        </button>
      </div>
    </div>

  );
}

// Plastik kartalar slaydi — yonma-yon suriladi
