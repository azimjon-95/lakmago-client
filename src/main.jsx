import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/theme.css';
import { startTextScale } from './lib/textScale';
import { installNoCopy } from './lib/noCopy';
import { startAppIconSync } from './lib/appIcon';
import { liveUpdateBoot } from './lib/liveUpdate';
import { pushBoot } from './lib/promoPush';
import { initNativeChrome } from './lib/nativeChrome';
import { restoreLastHome } from './lib/lastHome';
import { restoreResume } from './lib/resumeState';
import { getStartParam } from './lib/telegram';

// Matnni belgilash/nusxalash taqiqlangan (yozish maydonlaridan tashqari) — lib/noCopy.js, styles/theme.css
installNoCopy();

// Android shrift masshtabini render'dan OLDIN o'lchaymiz (lib/textScale.js)
startTextScale();

// Native ilova: joriy veb-versiya "tayyor" (aks holda 10 s da oldingisiga qaytadi) va oldin
// fonda yuklangan yangi versiya bo'lsa — splash paytida qo'llanadi (lib/liveUpdate.js). Veb/Telegram'da hech narsa qilmaydi.
liveUpdateBoot();

// Native ilova: bildirishnoma bosilganini render'dan OLDIN tinglaymiz (sovuq ochilishda ham taom sahifasi ochilsin).
// Rozilik bo'lmasa hech narsa so'ramaydi. Veb/Telegram'da hech narsa qilmaydi (lib/promoPush.js).
pushBoot();

// iOS 26 ilova: pastki menyu va header tizimning o'z Liquid Glass elementlari (lib/nativeChrome.js). Boshqa joyda hech narsa qilmaydi.
initNativeChrome();

// Ilova OS tomonidan fonda yopilib (yoki jim yangilanishdan keyin) tez qayta ochildi — mijoz o'sha sahifa
// va o'sha joyga, splash'siz qaytadi (lib/resumeState.js; faqat iOS/Android). Aks holda — oxirgi bo'lim.
if (!restoreResume({ hasDeepLink: Boolean(getStartParam()) })) {
  // Oxirgi bo'lim (Go / Market / To'yxonalar) — router ishga tushishidan oldin (lib/lastHome.js)
  restoreLastHome();
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// Mavsumiy ilova ikonkasi (faqat iOS/Android ilovada; sana bo'yicha avtomatik — APP-ICONS.md)
startAppIconSync();
