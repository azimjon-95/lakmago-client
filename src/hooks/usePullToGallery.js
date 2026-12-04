import { useEffect, useRef } from 'react';
import { haptic, getTelegram } from '@/lib/telegram';
import { pullFromDelta, tickIndex, releaseAction, canStartPull, lockAxis, PULL_SLOP } from '@/lib/pullToGallery';

/*
 * Sahifa eng tepada turganda pastga tortish → muqova cho'ziladi → yetarlicha tortilsa galereya ochiladi.
 * Holat DOM'ga to'g'ridan-to'g'ri yoziladi (CSS o'zgaruvchilari: --rp-pull px, --rp-pp 0..1; sinflar: is-pulling,
 * is-ready, is-settling) — har kadrda React qayta chizilmaydi, shuning uchun harakat silliq.
 *
 * Telegram Mini App'da pastga tortish ilovani yopmaydi (lib/telegram.js → disableVerticalSwipes) — bu ishora bizniki.
 * Tinglovchilar QO'LDA qo'shiladi: touchmove'da preventDefault uchun { passive: false } shart (components/PullToRefresh.jsx kabi).
 */
const SETTLE_MS = 340;

const tick = () => {
  const h = getTelegram()?.HapticFeedback;
  if (h?.selectionChanged) { try { h.selectionChanged(); } catch { /* qo'llab-quvvatlanmaydi */ } return; }
  try { navigator.vibrate?.(6); } catch { /* qo'llab-quvvatlanmaydi */ }
};

/**
 * @param {React.RefObject<HTMLElement>} heroRef  muqova elementi (CSS o'zgaruvchilari shunga yoziladi)
 * @param {{ hasGallery: () => boolean, open: () => void, disabled?: boolean }} opts
 */
export function usePullToGallery(heroRef, { hasGallery, open, disabled = false }) {
  const optsRef = useRef({ hasGallery, open, disabled });
  optsRef.current = { hasGallery, open, disabled };

  useEffect(() => {
    const hero = () => heroRef.current;
    const s = { start: null, axis: null, active: false, pull: 0, ready: false, tick: 0, timer: 0 };

    const paint = (pull, progress, ready) => {
      const h = hero();
      if (!h) return;
      h.style.setProperty('--rp-pull', `${pull.toFixed(1)}px`);
      h.style.setProperty('--rp-pp', progress.toFixed(3));
      h.classList.toggle('is-ready', ready);
    };

    const settle = () => {
      const h = hero();
      s.pull = 0; s.ready = false; s.tick = 0; s.active = false;
      if (!h) return;
      h.classList.remove('is-pulling');
      h.classList.add('is-settling');
      paint(0, 0, false);
      clearTimeout(s.timer);
      s.timer = setTimeout(() => {
        hero()?.classList.remove('is-settling');
        hero()?.style.removeProperty('--rp-pull');
        hero()?.style.removeProperty('--rp-pp');
      }, SETTLE_MS);
    };

    const reset = () => { s.start = null; s.axis = null; };

    const onStart = (e) => {
      const o = optsRef.current;
      const inPage = e.target?.closest?.('.restaurant-page');
      if (!inPage || o.disabled || !canStartPull({ scrollY: window.scrollY, touches: e.touches.length, hasGallery: o.hasGallery(), galleryOpen: false })) { reset(); return; }
      const t = e.touches[0];
      clearTimeout(s.timer);
      hero()?.classList.remove('is-settling');
      s.start = { x: t.clientX, y: t.clientY };
      s.axis = null; s.active = false;
    };

    const onMove = (e) => {
      if (!s.start) return;
      if (e.touches.length !== 1) { reset(); if (s.active) settle(); return; }
      const t = e.touches[0];
      const dx = t.clientX - s.start.x;
      const dy = t.clientY - s.start.y;
      if (!s.axis) {
        s.axis = lockAxis(dx, dy);
        if (!s.axis) return;
        if (s.axis === 'x') { reset(); return; }
      }
      // Tepaga yurish — oddiy skroll, aralashmaymiz
      if (dy <= PULL_SLOP) { if (s.active) settle(); return; }

      const { pull, progress, ready } = pullFromDelta(dy);
      if (!s.active) { s.active = true; hero()?.classList.add('is-pulling'); haptic('light'); }
      // Tebranish: har bosqichda yengil "tik"; chegaradan o'tganda kuchliroq, qaytganda yengil
      const ti = tickIndex(pull);
      if (ti !== s.tick && !(ready !== s.ready)) tick();
      s.tick = ti;
      if (ready !== s.ready) haptic(ready ? 'medium' : 'light');
      s.ready = ready; s.pull = pull;
      paint(pull, progress, ready);
      if (e.cancelable) e.preventDefault();
    };

    const onEnd = () => {
      if (!s.start) return;
      const wasActive = s.active;
      const action = wasActive ? releaseAction(s.pull) : 'none';
      reset();
      if (!wasActive) return;
      if (action === 'open') { haptic('rigid'); try { optsRef.current.open(); } catch { /* galereya ochilmadi — muqova baribir qaytadi */ } }
      settle();
    };

    const onCancel = () => { const was = s.active; reset(); if (was) settle(); };

    document.addEventListener('touchstart', onStart, { passive: true });
    document.addEventListener('touchmove', onMove, { passive: false });
    document.addEventListener('touchend', onEnd, { passive: true });
    document.addEventListener('touchcancel', onCancel, { passive: true });
    return () => {
      document.removeEventListener('touchstart', onStart);
      document.removeEventListener('touchmove', onMove);
      document.removeEventListener('touchend', onEnd);
      document.removeEventListener('touchcancel', onCancel);
      clearTimeout(s.timer);
    };
  }, [heroRef]);
}
