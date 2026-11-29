import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { translations, LANGUAGES } from './translations.js';

const STORAGE_KEY = 'lokmago_lang';
const DEFAULT_LANG = 'uz';

const I18nContext = createContext(null);

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved && translations[saved] ? saved : DEFAULT_LANG;
  });

  useEffect(() => {
    document.documentElement.lang = lang === 'ru' ? 'ru' : 'uz';
  }, [lang]);

  const setLang = useCallback((code) => {
    if (!translations[code]) return;
    setLangState(code);
    localStorage.setItem(STORAGE_KEY, code);
  }, []);

    /*
   * Tarjima funksiyasi — kalit topilmasa, uz'ga, u ham yŏq bŏlsa kalitniñ ŏziga qaytadi.
   *
   * Ixtiyoriy `params`: matndagi {nom} ŏrniga qiymat qŏyiladi —
   *   t('deliveryUpToKm', { km: 1 })  →  "1 km gaça"
   * TŎLIQ jumla tarjima qilinadi (sŏz tartibi tillarda har xil:
   * "1 km gaça" / "До 1 км"), şuniñ uçun bŏlaklarni yopiştirib
   * bŏlmaydi. `params` berilmasa — avvalgidek, heç narsa almaştirilmaydi
   * (matndagi {…} belgilari buzilmaydi). Topilmagan {nom} ŏz holiça qoladi.
   */
  const t = useCallback((key, params) => {
    const text = translations[lang]?.[key] ?? translations[DEFAULT_LANG]?.[key] ?? key;
    if (!params) return text;
    return text.replace(/\{(\w+)\}/g, (m, name) => (name in params ? String(params[name]) : m));
  }, [lang]);

  return (
    <I18nContext.Provider value={{ lang, setLang, t, languages: LANGUAGES }}>
      {children}
    </I18nContext.Provider>
  );
}

// Asosiy hook — komponentlarda ishlatiladi
export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n I18nProvider içida işlatilişi kerak');
  return ctx;
}

// Qisqa yordamçi — faqat t() kerak bŏlsa
export function useT() {
  return useI18n().t;
}
