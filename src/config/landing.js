/*
 * Landing sahifa (lokma.uz / lokmago.uz — brauzerdagi mehmon) uchun TASDIQLANGAN qiymatlar.
 *
 * Qoida (legal.js bilan bir xil): faqat HAQIQIY qiymat yoziladi. Bo'sh qoldirilgan narsa sahifada ko'rsatilmaydi
 * yoki «Tez orada» holatida turadi — taxminiy havola va soxta statistika YOZILMAYDI.
 *
 * To'ldirish: shu fayl yoki Vercel env (VITE_*). Kod o'zgartirish shart emas.
 */
const env = (k) => String(import.meta.env[k] ?? '').trim();

export const LANDING = {
  // Do'kon havolalari. Bo'sh bo'lsa — tugma «Tez orada» bo'lib turadi (bosilmaydi).
  appStoreUrl: env('VITE_APP_STORE_URL') || 'https://apps.apple.com/uz/app/lokma-go/id6824279044?l=ru',
  googlePlayUrl: env('VITE_GOOGLE_PLAY_URL') || 'https://play.google.com/store/apps/details?id=lokma.uz',

  // Telegram mini ilova (egasi bergan havola)
  telegramUrl: 'https://t.me/lokmagobot?startapp',

  // Hamkorlik aloqasi (egasi bergan): tepadagi telefon tugmasi ochadigan oyna
  phone: '+998508047844',
  telegramContact: 'Lokma_go',

  // «Hamkor bo'lish» tugmasi (restoran qo'shilishi). Bo'sh bo'lsa — tugma aloqa oynasini ochadi.
  partnerUrl: env('VITE_PARTNER_URL'),

  /*
   * «Biz haqimizda» qatoridagi raqamlar (faqat HAQIQIY, tekshirilgan; 3 tagacha). Bo'sh bo'lsa — o'rnida xizmatlar turadi.
   * Misol: [{ value: '500+', label: { uz: 'Hamkor restoran', ru: 'Ресторанов-партнёров' } }]
   */
  stats: [],
};
