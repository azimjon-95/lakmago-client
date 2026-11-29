// Telegram Login Widget — brauzer (Chrome/Safari) orqali kirish.
//
// Mini App'dagi Telegram.WebApp.initData BU YERDA MAVJUD EMAS
// (brauzerda Telegram runtime umuman yŏq) — şuniñ uçun
// butunlay boşqa mexanizm: https://core.telegram.org/widgets/login
// Telegram ŏziniñ <script> vidjetini yuklaydi, u tugma çizadi,
// foydalanuvchi Telegram orqali tasdiqlaganda global callback'ga
// {id, first_name, ..., hash} beradi — server buni
// verifyTelegramLoginWidget() bilan tekşiradi (initData'dan
// TEXNIK JIHATDAN FARQLI algoritm, backendga qarañ).

import { API_BASE, setAuthToken, setRefreshToken } from '@/api';

/*
 * MUHIM — `??` BU YERDA YETARLI EMAS EDI.
 * `??` faqat null/undefined'da zaxira qiymatga ŏtadi. Vercel'da
 * env ŏzgaruvçi YARATILGAN, lekin qiymati BŎŞ qoldirilsa,
 * import.meta.env.VITE_BOT_USERNAME === '' bŏladi — `??` buni
 * "qiymat bor" deb hisoblaydi va vidjetga bŏş username uzatiladi.
 * Telegram esa buña aynan "Username invalid" deb javob beradi.
 * Şuniñ uçun bŏsh/probel qiymat ham zaxiraga ŏtişi shart.
 */
const cleanName = (v, fallback = '') => {
  const cleaned = String(v ?? '').trim().replace(/^@/, '').replace(/^\/+|\/+$/g, '');
  return cleaned || fallback;
};

/*
 * DIQQAT — bot username'i "lokma" (o harfi bilan), "lakma" EMAS.
 * Loyihada bu ikkalasi bir neça marta çalkaşgan: domen
 * (lakma.uz / lokma.uz) va deploy hujjatidagi "lakmagobot" ham
 * xato edi. Haqiqiy bot: @lokmaGobot
 */
const BOT_USERNAME = cleanName(import.meta.env.VITE_BOT_USERNAME, 'lokmaGobot');

export function getDeviceId() {
  try {
    let id = localStorage.getItem('lokmago_device_id');
    if (!id) {
      id = crypto.randomUUID ? crypto.randomUUID() : `dev_${Date.now()}_${Math.random().toString(36).slice(2)}`;
      localStorage.setItem('lokmago_device_id', id);
    }
    return id;
  } catch {
    return '';
  }
}

/**
 * Telegram Login Widget scriptini konteynerga chizadi.
 *
 * @param {HTMLElement} container — vidjet tugmasi şu içiga çiziladi
 * @param {(profile) => void} onSuccess — muvaffaqiyatli login (server tasdiqlagandan keyin)
 * @param {(error: Error) => void} onError
 * @returns {() => void} cleanup — komponent unmount bŏlganda çaqiriş kerak
 */
/**
 * Telegram Login Widget'ni konteynerga chizadi.
 *
 * @param {HTMLElement} container
 * @param {(profile) => void} onSuccess - kiriş yakunlandi
 * @param {(err) => void} onError
 * @param {object} [hooks]
 * @param {() => void} [hooks.onWidgetReady] - vidjet ekranda paydo bŏldi
 * @param {() => void} [hooks.onAuthStart]   - mijoz Telegram'da tasdiqladi,
 *   serverga sŏrov ketdi. Aynan şu paytdan "kirilmoqda" kŏrsatiladi.
 */
export function renderTelegramLoginWidget(container, onSuccess, onError, hooks = {}) {
  const lang = hooks.lang;
  if (!container) return () => {};

  // Har bir Login Widget callback'i global window darajasida
  // bŏlişi şart (Telegram scripti şunday çaqiradi) — nom
  // tŏqnaşmasligi uçun bir martalik noyob nom yasaymiz.
  const callbackName = `__lokmagoTelegramAuth_${Date.now()}`;

  window[callbackName] = async (tgData) => {
    hooks.onAuthStart?.();
    try {
      const res = await fetch(`${API_BASE}/auth/telegram-web`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...tgData, platform: 'web', deviceId: getDeviceId() }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error || `Auth xatosi: ${res.status}`);
      }
      const data = await res.json();

      if (data.accessToken) setAuthToken(data.accessToken);
      else if (data.token) setAuthToken(data.token);
      if (data.refreshToken) setRefreshToken(data.refreshToken);

      onSuccess({
        telegramId: data.user.telegramId,
        firstName: data.user.firstName,
        lastName: data.user.lastName,
        username: data.user.username,
        languageCode: data.user.languageCode,
        photoUrl: data.user.photoUrl,
        phone: data.user.phone,
        addresses: data.user.addresses,
      });
    } catch (e) {
      onError?.(e);
    }
  };

  const script = document.createElement('script');
  script.src = 'https://telegram.org/js/telegram-widget.js?22';
  script.async = true;
  script.setAttribute('data-telegram-login', BOT_USERNAME);
  script.setAttribute('data-size', 'large');
  script.setAttribute('data-radius', '12');
  script.setAttribute('data-onauth', `${callbackName}(user)`);
  script.setAttribute('data-request-access', 'write');
  /*
   * Tugma matni ilova tiliga moslashadi. Berilmasa Telegram
   * brauzer tilini oladi va ŏzbek mijozga rusça "Войти через
   * Telegram" kŏrsatiladi — ilovaniñ qolgan qismi ŏzbekça
   * bŏlgani uçun bu ğalati kŏrinardi.
   */
  if (lang) script.setAttribute('data-lang', lang === 'ru' ? 'ru' : 'uz');

  /*
   * VIDJET TAYYORLIGINI KUZATISH.
   *
   * ILGARI: komponent mount bŏlişi bilan "Yuklanmoqda..."
   * yozuvi çiqarilardi va u FAQAT kiriş tugagaç ŏchardi.
   * Vidjet çizilgani heç kim tekşirmasdi, şuniñ uçun
   * yozuv vidjet allaqaçon ekranda turganda ham qolib
   * ketardi — mijoz uçun ilova doim "yuklanayotgandek"
   * kŏrinardi.
   *
   * ENDI: Telegram scripti konteynerga <iframe> qŏşişini
   * kuzatamiz va u paydo bŏlişi bilan yozuvni olib tashlaymiz.
   */
  const observer = new MutationObserver(() => {
    if (container.querySelector('iframe')) {
      hooks.onWidgetReady?.();
      observer.disconnect();
    }
  });
  observer.observe(container, { childList: true, subtree: true });

  // Skript umuman yuklanmasa (tarmoq, bloklovchi kengaytma) —
  // mijoz cheksiz kutib qolmasin.
  script.onerror = () => {
    observer.disconnect();
    onError?.(new Error('WIDGET_LOAD_FAILED'));
  };

  container.appendChild(script);

  return () => {
    observer.disconnect();
    delete window[callbackName];
    container.innerHTML = '';
  };
}
