/*
 * Android WebView (Telegram Mini App, Capacitor) tizim "Şrift ŏlçami" (textZoom) ni HAR BIR px şriftga kŏpaytiradi
 * (Samsung Note/S Ultra, "Katta şrift" yoqilgan telefonlarda matn 20-40 % kattalaşib, kartalar buziladi).
 * Chrome/Safari'da bunday emas. Bu plagin CSS'dagi har bir `font-size` ni `calc(<qiymat> / var(--tz, 1))` ga ŏraydi:
 * --tz (lib/textScale.js ŏlçaydi) 1 bŏlsa heç narsa ŏzgarmaydi; 1,3 bŏlsa dizayndagi ŏlçam qaytadi.
 * Faqat px / vw qiymatlar; em, %, inherit, var(...) tegilmaydi.
 */
export default function fontScale() {
  return {
    postcssPlugin: 'lokma-font-scale',
    Declaration(decl) {
      if (decl.prop !== 'font-size' || decl.__lokmaScaled) return;
      const v = decl.value.trim();
      if (/var\(|--tz|\bem\b|\d(em|rem|%)/.test(v)) return;
      if (!/\d(px|vw|vh)/.test(v)) return;
      decl.value = `calc(${v} / var(--tz, 1))`;
      decl.__lokmaScaled = true;
    },
  };
}
fontScale.postcss = true;
