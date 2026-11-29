/*
 * Yagona orqa-fon scroll qulfi (ref-count).
 *
 * NIMA UÇUN KERAK
 * ────────────────
 * Bir neçta modal/sheet mustaqil ravişda body/html overflow
 * yoki position:fixed qŏyib, "oldiñi" qiymatni ŏzida saqlardi.
 * Ular ketma-ket yoki birga oçilganda prev qiymat allaqaçon
 * "hidden" bŏlib qolardi — yopilganda ham overflow: hidden
 * qolib, sahifa scroll qotib qolardi. Refresh yordamida
 * tozalañani shundan.
 *
 * YEÇIM
 * ──────
 * Bitta hisoblagiç: birinçi lock stilni qŏyadi va asl
 * qiymatlarni eslab qoladi; oxirgi unlock asl holatga qaytaradi.
 * Oradagi lock/unlock stilni umuman ŏzgartirmaydi.
 *
 * iOS Safari uçun position:fixed + top:-scrollY işlatiladi —
 * oddiy overflow:hidden yetarli emas.
 */

let lockCount = 0;
let saved = null;

export function lockScroll() {
  if (typeof document === 'undefined') return;

  if (lockCount === 0) {
    const html = document.documentElement;
    const body = document.body;
    const scrollY = window.scrollY || window.pageYOffset || 0;

    saved = {
      htmlOverflow: html.style.overflow,
      bodyOverflow: body.style.overflow,
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyWidth: body.style.width,
      scrollY,
    };

    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    body.style.position = 'fixed';
    body.style.top = `-${scrollY}px`;
    body.style.width = '100%';
  }

  lockCount += 1;
}

export function unlockScroll() {
  if (typeof document === 'undefined') return;
  if (lockCount === 0) return;

  lockCount -= 1;

  if (lockCount === 0 && saved) {
    const html = document.documentElement;
    const body = document.body;
    const { htmlOverflow, bodyOverflow, bodyPosition, bodyTop, bodyWidth, scrollY } = saved;

    html.style.overflow = htmlOverflow;
    body.style.overflow = bodyOverflow;
    body.style.position = bodyPosition;
    body.style.top = bodyTop;
    body.style.width = bodyWidth;

    window.scrollTo(0, scrollY);
    saved = null;
  }
}