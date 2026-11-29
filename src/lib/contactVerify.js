import { api } from '@/api';
import { useUser } from '@/store/user';
import { getTelegram } from '@/lib/telegram';

/*
 * ═══ TELEFONNI TELEGRAM ORQALI TASDIQLAŞ (TZ) ═══
 * Telegram'niñ "raqamni ulaşiş" oynasi. Mijoz rozi bŏlsa, Telegram botga kontakt
 * yuboradi; server (services/phoneVerify.js) raqam aynan şu hisobga tegişli ekanini
 * tekşirib, phoneVerified qiladi.
 *   • Avtomatik sŏrov — BIR MARTA (har qurilma+hisob), natijasidan qat'i nazar qayta sŏralmaydi.
 *   • Rad etilsa ham heç narsa tŏxtamaydi — buyurtma jarayoniniñ qismi EMAS.
 */
const askedKey = (tgId) => `lokma_contact_asked_${tgId || 'x'}`;

export function canRequestContact() {
  const tg = getTelegram();
  return Boolean(tg?.requestContact) && (typeof tg.isVersionAtLeast !== 'function' || tg.isVersionAtLeast('6.9'));
}

/** Kontakt sŏraş; tasdiqlañaç profildan yañi raqamni oladi. @returns Promise<boolean> */
export function requestContactNow() {
  return new Promise((resolve) => {
    const tg = getTelegram();
    if (!canRequestContact()) { resolve(false); return; }
    try {
      tg.requestContact((sent) => {
        if (!sent) { resolve(false); return; }
        // Server kontaktni bot orqali oladi — biroz kutib profilni yangilaymiz
        setTimeout(async () => {
          try {
            const { user } = await api.getMe();
            if (user?.phone) useUser.getState().updateUser({ phone: user.phone, phoneVerified: Boolean(user.phoneVerified) });
            resolve(Boolean(user?.phoneVerified));
          } catch { resolve(false); }
        }, 1800);
      });
    } catch { resolve(false); }
  });
}

/** Ilova oçilgaç bir marta (tasdiqlanmagan bŏlsa) — oyna faqat şu bir marta avtomatik çiqadi */
export function maybeAskContactOnce() {
  const { user, authStatus } = useUser.getState();
  if (authStatus !== 'done' || user?.phoneVerified || !canRequestContact()) return;
  const key = askedKey(user?.telegramId);
  try {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, String(Date.now())); // natijadan qat'i nazar — qayta sŏralmaydi
  } catch { return; }
  requestContactNow();
}
