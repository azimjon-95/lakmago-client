/*
 * Landing sahifa (lokma.uz / lokmago.uz — brauzerdagi mehmon) uchun TASDIQLANGAN qiymatlar.
 *
 * Qoida (legal.js bilan bir xil): faqat HAQIQIY qiymat yoziladi. Bo'sh qoldirilgan narsa sahifada ko'rsatilmaydi
 * yoki «Tez orada» holatida turadi — taxminiy havola, soxta statistika va yozilgan sharh YOZILMAYDI.
 *
 * To'ldirish: shu fayl yoki Vercel env (VITE_*). Kod o'zgartirish shart emas.
 */
const env = (k) => String(import.meta.env[k] ?? '').trim();

export const LANDING = {
  // Do'kon havolalari. Bo'sh bo'lsa — tugma «Tez orada» bo'lib turadi (bosilmaydi).
  appStoreUrl: env('VITE_APP_STORE_URL') || 'https://apps.apple.com/uz/app/lokma-go/id6824279044?l=ru',     // https://apps.apple.com/uz/app/...
  googlePlayUrl: env('VITE_GOOGLE_PLAY_URL'), // https://play.google.com/store/apps/details?id=uz.lokma.go

  // Telegram mini ilova (egasi bergan havola)
  telegramUrl: 'https://t.me/lokmagobot?startapp',

  // «Hamkor bo'lish» tugmasi (restoran qo'shilishi). Bo'sh bo'lsa — tugma ko'rinmaydi.
  partnerUrl: env('VITE_PARTNER_URL'),

  /*
   * Raqamlar (faqat HAQIQIY, tekshirilgan). Bo'sh massiv — bo'lim ko'rinmaydi.
   * Misol: [{ value: '120+', label: { uz: 'Hamkor restoranlar', ru: 'Партнёров-ресторанов' } }]
   */
  stats: [],

  /*
   * Mijoz sharhlari (faqat HAQIQIY, ruxsat bilan). Bo'sh massiv — bo'lim ko'rinmaydi.
   * Misol: [{ name: 'Ism F.', text: { uz: '...', ru: '...' } }]
   */
  reviews: [],
};
