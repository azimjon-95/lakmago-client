import { useEffect } from 'react';

/*
 * To'liq ekranli oyna/varaq ochiq turganda pastdagi suzuvchi elementlar (menyu, savat paneli, operator, faol buyurtma belgisi)
 * oyna tugmalarini yopib qo'ymasligi uchun yashirinadi; oyna yopilganda tez va yumshoq qaytadi.
 *
 *   <html class="chrome-hidden">     — yashirin (CSS: styles/theme.css)
 *   <html class="chrome-returning">  — qaytish paytida ~450 ms: yumshoq o'tish (opacity + pastdan siljish)
 *
 * Hisoblagich: ikki oyna ketma-ket almashsa (biri yopilib, ikkinchisi ochilsa) menyu "pirpirab" qolmaydi.
 */
let open = 0;
let timer = null;
const root = () => document.documentElement;

export function hideChromeAcquire() {
  open += 1;
  clearTimeout(timer);
  root().classList.remove('chrome-returning');
  root().classList.add('chrome-hidden');
  let released = false;
  return () => {
    if (released) return;
    released = true;
    open = Math.max(0, open - 1);
    if (open > 0) return;
    root().classList.add('chrome-returning');
    root().classList.remove('chrome-hidden');
    clearTimeout(timer);
    timer = setTimeout(() => root().classList.remove('chrome-returning'), 450);
  };
}

/** active=false bo'lsa hech narsa qilmaydi (oyna doim mount, lekin ba'zan yopiq bo'lgan komponentlar uchun) */
export function useHideChrome(active = true) {
  useEffect(() => (active ? hideChromeAcquire() : undefined), [active]);
}
