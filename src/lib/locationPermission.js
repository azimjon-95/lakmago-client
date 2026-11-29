import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { getTelegram } from './telegram';
import { withTimeout } from './location';

/*
 * Joylaşuv ruxsati ALLAQAÇON berilganmi — HEÇ QANDAY oyna kŏrsatmasdan tekshiradi.
 * 'granted' → avto-aniqlash jim işlaydi; 'prompt'/'unknown' → useDistrictEngine oçilişda (24 soatda bir marta) tizim
 * oynasini kŏrsatadi (CLAUDE.md 2-qoida istisnosi); 'denied' → sŏralmaydi.
 * Qaytaradi: 'granted' | 'denied' | 'prompt' | 'unknown'
 */
export async function locationPermissionState() {
  try {
    if (Capacitor.isNativePlatform()) {
      const p = await Geolocation.checkPermissions();
      if (p.location === 'granted' || p.coarseLocation === 'granted') return 'granted';
      if (p.location === 'denied') return 'denied';
      return 'prompt';
    }
    const lm = getTelegram()?.LocationManager;
    if (lm) {
      // init oyna kŏrsatmaydi (faqat holatni ŏqiydi)
      if (!lm.isInited) await withTimeout(new Promise((r) => lm.init(() => r(true))), 4000, false);
      if (lm.isInited && lm.isLocationAvailable) {
        if (lm.isAccessGranted) return 'granted';
        if (lm.isAccessRequested) return 'denied';
        return 'prompt';
      }
    }
    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      const s = await navigator.permissions.query({ name: 'geolocation' });
      return s.state === 'granted' || s.state === 'denied' || s.state === 'prompt' ? s.state : 'unknown';
    }
  } catch { /* noma'lum — sŏramaymiz */ }
  return 'unknown';
}
