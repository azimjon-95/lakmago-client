import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'uz.lokma.go',
  appName: 'Lokma Go',
  webDir: 'dist',
  // Veb-kŏrinish foni = işga tuşiriş ekrani foni: native ekran tugagaç oq "çaqnaş" bŏlmasin (Splash.css bilan bir xil)
  backgroundColor: '#032A37',
  plugins: {
    // Taom takliflari: ilova oçiq turganda banner çiqmaydi (mijoz allaqaçon ilovada); yopiq/fonda — tizim kŏrsatadi
    PushNotifications: {
      presentationOptions: ['badge'],
    },
    /*
     * Jim yañilaniş (veb-qism) — ŎZ serverimizdan, bulutsiz (lib/liveUpdate.js, scripts/build-ota.mjs).
     * Plaginniñ avtomatik rejimi va Capgo serverlariga heç qanday sŏrov ŎCHIQ.
     * Yañi versiya 10 s içida "tayyorman" demasa (notifyAppReady) — oldiñisiga avtomatik qaytadi.
     * resetWhenUpdate: mijoz dŏkondan yañi native ilova ŏrnatsa — eski yuklañan veb-versiyalar tashlanadi.
     */
    CapacitorUpdater: {
      autoUpdate: false,
      updateUrl: '',
      statsUrl: '',
      channelUrl: '',
      appReadyTimeout: 10000,
      responseTimeout: 30,
      autoDeleteFailed: true,
      autoDeletePrevious: true,
      resetWhenUpdate: true,
      keepUrlPathAfterReload: false,
    },
  },
};

export default config;
