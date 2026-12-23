/*
 * ═══ MATNNI NUSXALASHNI TAQIQLASH (iOS / Android ilova, Telegram Mini App, veb) ═══
 *
 * Mijoz sahifadagi matnni belgilab, nusxalab (yoki "Ulashish/Qidirish" menyusi orqali) olib ketolmaydi.
 * Qatlamlar (har biri alohida — biri ishlamasa boshqasi ushlaydi):
 *   1) CSS (styles/theme.css): user-select: none + -webkit-touch-callout: none — belgilash tutqichlari va menyu chiqmaydi
 *   2) selectstart / dragstart / contextmenu — belgilash, sudrab olish va uzoq bosish menyusi bekor qilinadi
 *   3) copy / cut — foydalanuvchi tomonidan boshlangan nusxalash bekor qilinadi (buferga hech narsa tushmaydi)
 *   4) selectionchange — Android WebView tutqichlari paydo bo'lib qolsa, belgilash darhol olib tashlanadi
 *
 * ISTISNOLAR (ataylab):
 *   • Yozish maydonlari (input / textarea / contenteditable) — mijoz o'z yozganini tahrirlay oladi (qo'yish ham ishlaydi);
 *     faqat-o'qish (readonly/disabled) maydonlardan nusxa olinmaydi.
 *   • Dastur o'zi bajaradigan nusxalash TUGMALARI (referal havola, to'lov raqami, xato hisoboti): navigator.clipboard
 *     hodisa chiqarmaydi; `document.execCommand('copy')` zaxira yo'li esa shu faylda o'raladi va ruxsat etiladi.
 */

const EDITABLE = 'input, textarea, [contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"]';
const TEXT_INPUT_TYPES = /^(text|search|tel|email|url|password|number|)$/i;

const elOf = (n) => (n && n.nodeType === 3 ? n.parentElement : n) || null;

/** Mijoz o'zi yozadigan (tahrirlanadigan) maydonmi */
export function isEditable(node) {
  const el = elOf(node);
  if (!el || typeof el.closest !== 'function') return false;
  const f = el.closest(EDITABLE);
  if (!f) return false;
  if (f.tagName === 'INPUT' && !TEXT_INPUT_TYPES.test(f.type || '')) return false;
  return true;
}

/** Faqat-o'qish/o'chirilgan maydon — undan nusxa olish mumkin emas */
const isLocked = (node) => {
  const f = elOf(node)?.closest?.(EDITABLE);
  return Boolean(f && (f.readOnly || f.disabled));
};

/**
 * Nusxalash taqiqini yoqadi. `doc`/`win` — test uchun almashtiriladi. Qaytaradi: o'chirish funksiyasi.
 */
export function installNoCopy(doc = document, win = window) {
  let programmatic = false;

  const block = (e) => { e.preventDefault?.(); e.stopPropagation?.(); return false; };
  const onSelectStart = (e) => { if (!isEditable(e.target)) block(e); };
  const onContext = (e) => { if (!isEditable(e.target) || isLocked(e.target)) block(e); };
  const onDrag = (e) => { block(e); };
  const onCopy = (e) => {
    if (programmatic) return;                                   // ilovaning o'z "Nusxalash" tugmasi
    const active = doc.activeElement;
    if (isEditable(active) && !isLocked(active)) return;        // o'z yozganini nusxalash/kesish
    try { e.clipboardData?.setData('text/plain', ''); } catch { /* ignore */ }
    block(e);
  };
  const onSelectionChange = () => {
    if (isEditable(doc.activeElement)) return;
    const sel = doc.getSelection?.();
    if (sel && sel.rangeCount && !sel.isCollapsed) sel.removeAllRanges();
  };

  const opts = { capture: true };
  doc.addEventListener('selectstart', onSelectStart, opts);
  doc.addEventListener('contextmenu', onContext, opts);
  doc.addEventListener('dragstart', onDrag, opts);
  doc.addEventListener('copy', onCopy, opts);
  doc.addEventListener('cut', onCopy, opts);
  doc.addEventListener('selectionchange', onSelectionChange);

  // Dasturiy nusxalash (execCommand zaxira yo'li) — hodisa sinxron chiqadi, shu vaqtda ruxsat beriladi
  const orig = doc.execCommand ? doc.execCommand.bind(doc) : null;
  if (orig) {
    doc.execCommand = (cmd, ...rest) => {
      if (/^(copy|cut)$/i.test(String(cmd))) {
        programmatic = true;
        try { return orig(cmd, ...rest); } finally { programmatic = false; }
      }
      return orig(cmd, ...rest);
    };
  }

  return () => {
    doc.removeEventListener('selectstart', onSelectStart, opts);
    doc.removeEventListener('contextmenu', onContext, opts);
    doc.removeEventListener('dragstart', onDrag, opts);
    doc.removeEventListener('copy', onCopy, opts);
    doc.removeEventListener('cut', onCopy, opts);
    doc.removeEventListener('selectionchange', onSelectionChange);
    if (orig) doc.execCommand = orig;
  };
}
