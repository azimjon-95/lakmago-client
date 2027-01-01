import { useRef, useState, useCallback, useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { useT } from '@/i18n';
import { tapHaptic } from '@/lib/tapHaptic';
import { lightStatusBarIcons } from '@/lib/statusBar';
import { isNativeApp } from '@/lib/clientInfo';
import { GUARD_SLOP, START_SLOP, THRESHOLD, hapticStep, pullAxis, resist, runRefresh } from '@/lib/pullRefresh';
import robot from './robot.webp';
import './PullToRefresh.css';

const SUCCESS_MS = 1100;
const ERROR_MS = 6000;
const CLOSE_MS = 380;
const TEXT = { pulling: 'ptrPull', ready: 'ptrReady', refreshing: 'ptrLoading', success: 'ptrDone', error: 'ptrError' };

/** Gorizontal karusel ichidan boshlangan harakat — bizniki emas */
function insideHorizontalScroller(node, root) {
  let el = node;
  while (el && el !== root && el !== document.body) {
    if (el.scrollWidth > el.clientWidth + 4) {
      const ox = getComputedStyle(el).overflowX;
      if (ox === 'auto' || ox === 'scroll') return true;
    }
    el = el.parentElement;
  }
  return false;
}

/**
 * Pastga tortib yangilash — SAHIFA SILJIMAYDI.
 *
 * Kontentga transform/height/padding HECH QACHON qo'yilmaydi: robotli oyna document.body'dagi alohida
 * position:fixed qatlam (portal), u yuqoridan pastga tushadi. Tortish masofasi React holati emas, balki
 * overlay'dagi --ptr-p (0..1) — har kadrda sahifa qayta render bo'lmaydi.
 */
export function PullToRefresh({ onRefresh, children }) {
  const t = useT();
  const [phase, setPhaseState] = useState('idle'); // idle|pulling|ready|refreshing|success|error
  const [closing, setClosing] = useState(false);
  const phaseRef = useRef('idle');
  const progress = useRef(0);
  const wrap = useRef(null);
  const overlay = useRef(null);
  const timer = useRef(null);
  const alive = useRef(true);
  const refreshFn = useRef(onRefresh);
  refreshFn.current = onRefresh;

  const setPhase = useCallback((p) => { if (phaseRef.current !== p) { phaseRef.current = p; setPhaseState(p); } }, []);
  const paint = useCallback((p) => { progress.current = p; overlay.current?.style.setProperty('--ptr-p', p.toFixed(3)); }, []);
  const close = useCallback(() => {
    clearTimeout(timer.current);
    setClosing(true);
    timer.current = setTimeout(() => { setClosing(false); setPhase('idle'); }, CLOSE_MS);
  }, [setPhase]);

  const start = useCallback(async () => {
    if (phaseRef.current === 'refreshing') return; // takroriy so'rov yo'q
    clearTimeout(timer.current);
    setClosing(false);
    setPhase('refreshing');
    paint(1);
    const ok = await runRefresh(() => refreshFn.current?.());
    if (!alive.current) return;
    tapHaptic('soft', true);
    setPhase(ok ? 'success' : 'error');
    timer.current = setTimeout(close, ok ? SUCCESS_MS : ERROR_MS);
  }, [close, paint, setPhase]);

  // Overlay birinchi chizilishida joriy tortish masofasi qo'llansin (bo'sh kadr chiqmasin)
  const visible = phase !== 'idle';
  useLayoutEffect(() => { if (visible) paint(progress.current); }, [visible, paint]);

  useEffect(() => {
    alive.current = true;
    const img = new Image(); img.src = robot; // robot birinchi tortishda darhol chiqsin
    return () => { alive.current = false; clearTimeout(timer.current); };
  }, []);

  // To'q fon status bar ostiga tushadi — ilovada soat/batareya oq bo'lsin
  useEffect(() => (visible && !closing && isNativeApp() ? lightStatusBarIcons() : undefined), [visible, closing]);

  // touchmove'da preventDefault kerak — React'ning passiv tinglovchisi yaramaydi
  useEffect(() => {
    const node = wrap.current;
    if (!node) return undefined;
    let from = null; let axis = null; let drive = false; let step = 0;

    const onStart = (e) => {
      from = null; axis = null; drive = false;
      if (e.touches.length !== 1 || (window.scrollY || 0) > 0 || insideHorizontalScroller(e.target, node)) return;
      from = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };
    const cancel = () => { if (drive) { drive = false; close(); } from = null; };
    const onMove = (e) => {
      if (!from) return;
      if (e.touches.length !== 1) { cancel(); return; }
      const dx = e.touches[0].clientX - from.x;
      const dy = e.touches[0].clientY - from.y;
      // iOS/Android'ning o'z «rezina» siljishi ham boshlanmasin: sahifa joyida qotib turadi
      if (axis !== 'x' && pullAxis(dx, dy, GUARD_SLOP) === 'v' && e.cancelable) e.preventDefault();
      if (!axis) {
        axis = pullAxis(dx, dy);
        if (!axis) return;
        if (axis === 'x') { from = null; return; }
        // Yangilanish/natija ko'rinib turganda yangi tortish boshlanmaydi
        if (['refreshing', 'success', 'error'].includes(phaseRef.current)) return;
        clearTimeout(timer.current);
        setClosing(false);
        drive = true; step = 0;
      }
      if (!drive) return;
      if (e.cancelable) e.preventDefault();
      const p = Math.min(1, resist(dy - START_SLOP) / THRESHOLD);
      const next = hapticStep(p);
      if (next > step) tapHaptic('soft', next === 3);
      step = next;
      paint(p);
      setPhase(p >= 1 ? 'ready' : 'pulling');
    };
    const onEnd = () => {
      if (drive) { drive = false; if (phaseRef.current === 'ready') start(); else close(); }
      from = null;
    };

    node.addEventListener('touchstart', onStart, { passive: true });
    node.addEventListener('touchmove', onMove, { passive: false });
    node.addEventListener('touchend', onEnd, { passive: true });
    node.addEventListener('touchcancel', cancel, { passive: true });
    return () => {
      node.removeEventListener('touchstart', onStart);
      node.removeEventListener('touchmove', onMove);
      node.removeEventListener('touchend', onEnd);
      node.removeEventListener('touchcancel', cancel);
    };
  }, [close, paint, setPhase, start]);

  return (
    <div ref={wrap} style={{ position: 'relative' }}>
      {children}
      {visible && createPortal(
        <div ref={overlay} className={`ptr ptr--${phase}${closing ? ' ptr--closing' : ''}`} data-phase={closing ? 'closing' : phase}>
          <div className="ptr__sky" aria-hidden="true"><i /><i /><i /><i /></div>
          <div className="ptr__stage">
            <div className="ptr__bot" aria-hidden="true">
              <span className="ptr__ring ptr__ring--back"><b /></span>
              <img src={robot} alt="" width="78" height="77" draggable="false" />
              <span className="ptr__ring ptr__ring--front"><b /></span>
            </div>
            <div className="ptr__panel">
              <span className="ptr__text" role="status"><span key={phase}>{t(TEXT[phase])}</span></span>
              {phase === 'success' ? (
                <svg className="ptr__check" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" /><path d="M7 12.4l3.4 3.4L17 9" /></svg>
              ) : phase === 'error' ? (
                <button type="button" className="ptr__retry" onClick={start}>{t('retry')}</button>
              ) : (
                <span className="ptr__dots" aria-hidden="true"><i /><i /><i /></span>
              )}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
