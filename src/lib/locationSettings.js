import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { NativeSettings, AndroidSettings, IOSSettings } from 'capacitor-native-settings';
import { canOpenLocationSettings, openLocationSettings } from './location';
import { isTelegramEnv } from './telegram';

/*
 * ═══ JOYLAŞUV SOZLAMALARIGA YŎL (platformalar bŏyiça) ═══
 *
 *   android  — GPS ŏçiq: tizimniñ «Joylaşuv» sozlamasi; ilova ruxsati ŏçiq: avval ruxsat qayta sŏraladi
 *              (Android "boşqa sŏralmasin" bŏlmasa oyna çiqadi), bŏlmasa ilovaniñ «App info» sahifasi.
 *   ios      — Apple faqat ilovaniñ ŏz sozlamalar sahifasini oçişga ruxsat beradi (Joylashuv xizmatlari
 *              sahifasini emas): ilova sozlamalari oçiladi + qisqa yŏriqnoma.
 *   telegram — Telegram LocationManager.openSettings() (Bot API 8.0+).
 *   web      — brauzer sozlamalarini dasturdan oçib bŏlmaydi: yŏriqnoma + «Qayta uriniş».
 *
 * NativeSettings plagini (capacitor-native-settings) faqat YAÑI native build'da bor. Eski ilova versiyalarida
 * plagin yŏq → iOS'da `app-settings:`, Android'da ruxsatni qayta sŏraş / yŏriqnoma (ilova buzilmaydi).
 */
export function locationPlatform() {
  try {
    if (Capacitor.isNativePlatform()) return Capacitor.getPlatform() === 'ios' ? 'ios' : 'android';
    if (isTelegramEnv()) return 'telegram';
  } catch { /* */ }
  return 'web';
}

const hasNativeSettings = () => {
  try { return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('NativeSettings'); } catch { return false; }
};

async function openNative({ android, ios }) {
  if (!hasNativeSettings()) return false;
  try {
    const r = await NativeSettings.open({ optionAndroid: android, optionIOS: ios });
    return r?.status !== false;
  } catch { return false; }
}

/**
 * Joylaşuvni yoqişga yŏnaltiradi.
 * @param {'services'|'permission'} what — GPS (qurilma joylaşuv xizmati) ŏçiqmi yoki ilova ruxsati
 * Qaytaradi: 'granted' (darhol ruxsat berildi) | 'opened' (sozlamalar oçildi — qaytgaç qayta tekşiriladi) | 'manual'
 */
export async function openAppLocationSettings(what = 'permission') {
  const p = locationPlatform();
  if (p === 'telegram') return canOpenLocationSettings() && openLocationSettings() ? 'opened' : 'manual';
  if (p === 'android') {
    if (what === 'services') return (await openNative({ android: AndroidSettings.Location, ios: IOSSettings.App })) ? 'opened' : 'manual';
    try {
      const r = await Geolocation.requestPermissions({ permissions: ['location', 'coarseLocation'] });
      if (r.location === 'granted' || r.coarseLocation === 'granted') return 'granted';
    } catch { /* */ }
    return (await openNative({ android: AndroidSettings.ApplicationDetails, ios: IOSSettings.App })) ? 'opened' : 'manual';
  }
  if (p === 'ios') {
    if (await openNative({ android: AndroidSettings.ApplicationDetails, ios: IOSSettings.App })) return 'opened';
    try { window.location.href = 'app-settings:'; return 'opened'; } catch { return 'manual'; }
  }
  return 'manual';
}
