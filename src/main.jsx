import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/theme.css';
import { startTextScale } from './lib/textScale';
import { startAppIconSync } from './lib/appIcon';
import { liveUpdateBoot } from './lib/liveUpdate';
import { pushBoot } from './lib/promoPush';
import { restoreLastHome } from './lib/lastHome';

// Android şrift masştabini render'dan OLDIN ŏlçaymiz (lib/textScale.js)
startTextScale();

// Native ilova: joriy veb-versiya "tayyor" (aks holda 10 s da oldiñisiga qaytadi) va oldin
// fonda yuklañan yañi versiya bŏlsa — splash paytida qŏllanadi (lib/liveUpdate.js). Veb/Telegram'da heç narsa qilmaydi.
liveUpdateBoot();

// Native ilova: bildirişnoma bosilganini render'dan OLDIN tiñlaymiz (sovuq oçilişda ham taom sahifasi oçilsin).
// Rozilik bŏlmasa heç narsa sŏramaydi. Veb/Telegram'da heç narsa qilmaydi (lib/promoPush.js).
pushBoot();

// Oxirgi bŏlim (Go / Market / Tŏyxonalar) — router işga tuşişidan oldin (lib/lastHome.js)
restoreLastHome();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// Mavsumiy ilova ikonkasi (faqat iOS/Android ilovada; sana bŏyiça avtomatik — APP-ICONS.md)
startAppIconSync();
