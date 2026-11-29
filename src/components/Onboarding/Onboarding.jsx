import { useState } from 'react';
import { Icon } from '@/components/Icon';
import { useT } from '@/i18n';
import { useUser } from '@/store/user';
import { AddressFlow } from '@/components/AddressFlow/AddressFlow';
import './Onboarding.css';
import { api } from '@/api';

/*
 * ═══════════════════════════════════════════════════════════
 * BIRINÇI KIRIŞDAGI SOZLAŞ (onboarding)
 * ═══════════════════════════════════════════════════════════
 *
 * Ikki qadam:
 *   1) Ism va familiya
 *   2) Yetkaziş manzili (mavjud AddressFlow qayta işlatiladi)
 *
 * ─── NIMA UÇUN ISM QAYTA SŎRALADI ───
 * Telegram ism/familiyani ŏzi beradi, lekin kŏp mijozlar u
 * yerda taxallus, emoji yoki qisqartma yozib qŏygan bŏladi
 * ("Aka", "🔥Bek🔥"). Kuryer va restoran uçun bu yaramaydi.
 * Şuniñ uçun sŏraymiz — LEKIN MAJBUR QILMAYMIZ: "Ŏtkazib
 * yuboriş" bosilsa Telegram'dagi nom ŏz holiça qoladi.
 *
 * ─── QAÇON KŎRSATILADI ───
 * Mijozniñ saqlañan manzili YŎQ bŏlsa. Bu şart ataylab
 * tanlañan:
 *   • qŏşimça "onboardingDone" bayroği, ya'ni server va
 *     model ŏzgarişi TALAB QILINMAYDI
 *   • manzillar serverdan keladi, şuniñ uçun bir qurilmada
 *     tŏldirilsa boşqasida QAYTA sŏralmaydi
 *   • manzil buyurtma uçun baribir şart — ya'ni bu qadam
 *     sun'iy tŏsiq emas, mijozga keyin baribir kerak bŏladi
 *
 * Yopib yuborilsa localStorage'ga belgi qŏyiladi va şu sessiya
 * davomida qayta bezovta qilmaydi.
 */

const DISMISS_KEY = 'lokmago_onboarding_dismissed';

export function Onboarding({ onDone }) {
  const t = useT();
  const user = useUser((s) => s.user);
  const updateUser = useUser((s) => s.updateUser);
  const addAddress = useUser((s) => s.addAddress);

  const [step, setStep] = useState('name');
  const [firstName, setFirstName] = useState(user?.firstName || '');
  const [lastName, setLastName] = useState(user?.lastName || '');
  const [saving, setSaving] = useState(false);

  // Ikkalasi ham bŏş bŏlsa "Yuboriş" işlamaydi
  const canSubmit = firstName.trim().length > 0 && lastName.trim().length > 0;

  const finish = () => {
    try { localStorage.setItem(DISMISS_KEY, '1'); } catch { /* e'tiborsiz */ }
    onDone?.();
  };

  const submitName = async () => {
    if (!canSubmit || saving) return;
    setSaving(true);

    /*
     * Nom AVVAL lokal holatga yoziladi, keyin serverga. Şunday
     * qiliñanda mijoz keyiñi qadamga darhol ŏtadi va sekin
     * tarmoqda kutib turmaydi. Server sŏrovi muvaffaqiyatsiz
     * bŏlsa ham oqim tŏxtamaydi — nom keyin profil sahifasidan
     * ham ŏzgartirilişi mumkin.
     */
    updateUser({ firstName: firstName.trim(), lastName: lastName.trim() });
    setStep('address');
    setSaving(false);

    try {
      await api.updateMe({ firstName: firstName.trim(), lastName: lastName.trim() });
    } catch { /* lokal holat baribir yangilandi */ }
  };

  if (step === 'address') {
    return (
      <div className="onb-portal">
        <AddressFlow
          startStep="permission"
          onSave={async (address) => { await addAddress(address); finish(); }}
          onClose={finish}
        />
      </div>
    );
  }

  return (
    <div className="onb">
      <div className="onb__card">
        <div className="onb__badge"><Icon name="user" size={26} color="var(--brand-text)" /></div>

        <h1 className="onb__title">{t('onbNameTitle')}</h1>
        <p className="onb__text">{t('onbNameText')}</p>

        <label className="onb__field">
          <span className="onb__label">{t('firstNameLabel')}</span>
          <input
            className="onb__input"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            placeholder={t('firstNamePlaceholder')}
            autoComplete="given-name"
            maxLength={60}
          />
        </label>

        <label className="onb__field">
          <span className="onb__label">{t('lastNameLabel')}</span>
          <input
            className="onb__input"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            placeholder={t('lastNamePlaceholder')}
            autoComplete="family-name"
            maxLength={60}
          />
        </label>

        <div className="onb__actions">
          {/*
            "Ŏtkazib yuboriş" ATAYLAB kam kŏzga taşlanadi:
            u zaxira yŏl, asosiy harakat emas. Lekin YAŞIRIN
            ham emas — mijoz Telegram'dagi nomi bilan qolişni
            tanlaşi mumkin.
          */}
          <button type="button" onClick={() => setStep('address')} className="onb__skip">
            {t('skipStep')}
          </button>

          <button
            type="button"
            onClick={submitName}
            disabled={!canSubmit || saving}
            className="onb__submit"
          >
            {t('submitBtn')}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Sozlaş kerakmi — App şu orqali tekshiradi. */
export function needsOnboarding(user) {
  if (!user) return false;
  try { if (localStorage.getItem(DISMISS_KEY)) return false; } catch { /* e'tiborsiz */ }
  return !(user.addresses?.length > 0);
}
