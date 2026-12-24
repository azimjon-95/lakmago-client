import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '@/api';
import { tapHaptic } from '@/lib/tapHaptic';
import { useT } from '@/i18n';
import { useUI } from '@/store/ui';
import { useModalBackClose } from '@/hooks/useModalBackClose';
import { useLockScroll } from '@/hooks/useLockScroll';
import { getPendingPayments } from '@/lib/pendingPayment';
import { PromoCard, promoImg } from './PromoCard';
import { PromoBanner } from './PromoBanner';
import { markSeen } from './promoSeen';
import { MODAL_FORMATS, formatOf, loadPromos, preloadImage, usePromoStore, watchPromoDistrict } from './promoStore';
import './PromoModals.css';
import { openLink as openExternalLink } from '@/lib/openLink';

export { resolveInstallPromos } from './promoStore';

/*
 * ═══ REKLAMA TIZIMI (mijoz) ═══
 * 5 format: center / sheet / fullscreen (modal) + floating (suzuvchi) / inline (sahifa ichida, PromoInline.jsx).
 *
 * Qoidalar (TZ 4–5):
 *  • Ilova ochilishi bilan chiqmaydi: bosh sahifa ko'ringach `delaySec` (standart 2 s) kutiladi.
 *  • Bir vaqtda FAQAT bitta modal; bir sessiyada modal bir marta — yopilgach darhol keyingisi chiqmaydi.
 *  • Chiqmaydi: checkout / to'lov / buyurtma kuzatuvi, kutilayotgan to'lov, klaviatura ochiq, boshqa modal ochiq.
 *  • Yopish: X, Android Orqaga, sheet — pastga surish, (ixtiyoriy) orqa fon, Esc.
 *  • Chastota va targeting — serverda (foydalanuvchi/qurilma + kampaniya); localStorage faqat qo'shimcha himoya.
 *  • Ochiq paytda orqa sahifa: scroll qulfi + `inert` (bosilmaydi, fokus kirmaydi).
 */
const START_DELAY = 900;      // bosh sahifa ko'ringach eng kam kutish
const ARM_MS = 350;           // ochilish zahoti tasodifiy bosish (orqa fon) hisobga olinmaydi
const POLL_MS = 700;          // xalaqit beruvchi holat tugashini kutish
const FLOAT_AFTER_MODAL = 8000;

const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const track = (id, kind, btn) => api.trackPromoModal?.(id, kind, btn)?.catch?.(() => {});
const plain = (s = '') => String(s).replace(/\*/g, '').replace(/\s+/g, ' ').trim();
const num = (v, d) => (Number.isFinite(Number(v)) && v !== '' && v !== null ? Number(v) : d);

/** Reklama ko'rsatish MUMKIN EMAS holatlar (null — mumkin) */
export function blockedReason(pathname, { allowPaths = ['/'] } = {}) {
  if (!allowPaths.includes(pathname)) return 'route';
  try { if (getPendingPayments().length) return 'payment'; } catch { /* xotira yopiq */ }
  if (useUI.getState().modalCount > 0) return 'modal';
  if (document.documentElement.dataset.promoOpen === '1') return 'promo';
  const el = document.activeElement;
  if (el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)) return 'keyboard';
  const vv = window.visualViewport;
  if (vv && vv.height < window.innerHeight * 0.75) return 'keyboard';
  return null;
}

function openLink(link, navigate) {
  if (!link) return;
  if (link.startsWith('/')) navigate(link);
  else openExternalLink(link);
}

const animVars = (p, calm) => {
  const a = p.anim || {};
  const open = calm ? 200 : num(a.openMs, 400);
  const close = calm ? 160 : num(a.closeMs, 260);
  return {
    '--pm-open': `${open}ms`, '--pm-close': `${close}ms`,
    '--pm-blur': `${calm ? 0 : num(a.blur, 8)}px`, '--pm-overlay': num(a.overlay, 0.5),
    '--pm-stagger': `${calm ? 0 : num(a.stagger, 60)}ms`,
    _open: open, _close: close,
  };
};

/* ───────────── Modal (center / sheet / fullscreen) ───────────── */
function PromoModalView({ promo, onDone }) {
  const t = useT();
  const navigate = useNavigate();
  // «Rasm + matn» har doim pastdan chiqadigan, chap/o‘ng/past chetga tegib turuvchi varaq (ekranning ~58%)
  const fmt = promo.template === 'media' ? 'sheet' : formatOf(promo);
  const calm = reduceMotion();
  const preset = calm ? 'minimal' : (promo.anim?.preset || 'soft');
  const vars = animVars(promo, calm);
  const [phase, setPhase] = useState('in'); // in | open | out
  const closing = useRef(false);
  const armedAt = useRef(Date.now() + ARM_MS);
  const stageRef = useRef(null);
  const dialogRef = useRef(null);
  const drag = useRef(null);
  const [dragged, setDragged] = useState(false);
  const pending = useRef(null);

  const showClose = promo.showClose !== false;

  const finish = useCallback((ms) => {
    setTimeout(() => { onDone(); pending.current?.(); }, ms);
  }, [onDone]);

  const close = useCallback((reason = 'dismiss', after) => {
    if (closing.current) return;          // animatsiya tugamasdan qayta bosish — e'tiborsiz
    closing.current = true;
    pending.current = after || null;
    if (reason !== 'click') track(promo.id, 'dismiss');
    if (reason !== 'swipe') tapHaptic();
    setPhase('out');
    finish(vars._close + 20);
  }, [promo.id, finish, vars._close]);

  // Ko'rildi: serverga + qurilmada; ochilish tugagach animatsiya klassi olib tashlanadi (drag uchun)
  useEffect(() => {
    markSeen(promo);
    track(promo.id, 'shown');
    const t = setTimeout(() => setPhase((p) => (p === 'in' ? 'open' : p)), vars._open + 60);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useModalBackClose(true, () => close('back'));
  useLockScroll(true);

  // Orqa sahifa: bosilmaydi va fokus kirmaydi; fokus oynaga o'tadi va yopilganda qaytadi
  useEffect(() => {
    const root = document.getElementById('root');
    const prevFocus = document.activeElement;
    root?.setAttribute('inert', '');
    root?.setAttribute('aria-hidden', 'true');
    document.documentElement.dataset.promoOpen = '1';
    dialogRef.current?.focus({ preventScroll: true });
    const onKey = (e) => { if (e.key === 'Escape') close('esc'); };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      root?.removeAttribute('inert');
      root?.removeAttribute('aria-hidden');
      document.documentElement.dataset.promoOpen = '';
      try { prevFocus?.focus?.({ preventScroll: true }); } catch { /* element yo'q */ }
    };
  }, [close]);

  const act = useCallback((link, btn) => {
    if (!link || closing.current) return;
    track(promo.id, 'click', btn);
    close('click', () => openLink(link, navigate));
  }, [promo.id, close, navigate]);

  // Sheet: bosh barmoq bilan sinxron surish; yetarli bo'lsa yopiladi, bo'lmasa joyiga qaytadi
  const onPointerDown = (e) => {
    if (fmt !== 'sheet' || closing.current || phase === 'in' || (e.pointerType === 'mouse' && e.button !== 0)) return;
    drag.current = { y: e.clientY, x: e.clientX, t: performance.now(), dy: 0, on: false, id: e.pointerId };
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    const dy = e.clientY - d.y;
    if (!d.on) {
      if (Math.abs(dy) < 6 || Math.abs(dy) < Math.abs(e.clientX - d.x)) return;
      d.on = true; setDragged(true);
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    }
    d.dy = dy;
    const el = stageRef.current;
    if (el) { el.style.transition = 'none'; el.style.transform = `translate3d(0, ${dy > 0 ? dy : dy * 0.12}px, 0)`; }
    const bd = dialogRef.current?.querySelector('.pmx-backdrop');
    if (bd) bd.style.opacity = String(Math.max(0.2, 1 - Math.max(0, dy) / (el?.offsetHeight || 500)));
  };
  const onPointerUp = (e) => {
    const d = drag.current; drag.current = null;
    if (!d?.on) return;
    const el = stageRef.current;
    const v = d.dy / Math.max(1, performance.now() - d.t);
    const bd = dialogRef.current?.querySelector('.pmx-backdrop');
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
    if (d.dy > 90 || (v > 0.6 && d.dy > 30)) {
      if (el) { el.style.transition = `transform ${vars._close}ms cubic-bezier(0.32,0.72,0,1)`; el.style.transform = 'translate3d(0, 105%, 0)'; }
      close('swipe');
    } else {
      if (el) { el.style.transition = 'transform 280ms cubic-bezier(0.22,1,0.36,1)'; el.style.transform = 'translate3d(0,0,0)'; }
      if (bd) bd.style.opacity = '';
      setTimeout(() => { if (el) { el.style.transition = ''; el.style.transform = ''; } setDragged(false); }, 300);
    }
  };
  const swallowClick = (e) => { if (drag.current?.on) { e.preventDefault(); e.stopPropagation(); } };

  const onBackdrop = () => {
    if (promo.backdropClose && Date.now() > armedAt.current) close('backdrop');
  };

  const label = plain(promo.title) || 'Taklif';
  const cardProps = {
    promo,
    onClose: showClose && fmt !== 'fullscreen' ? () => close('x') : undefined,
    onAction: () => act(promo.link),
    onButton: (i, b) => act(b?.link, i),
    laterLabel: t('updateLater'),
  };

  return createPortal(
    <div
      ref={dialogRef}
      className={`pmx pmx--${fmt} pmx--tpl-${promo.template || 'standard'} pmx--pre-${preset} pmx--${phase}${calm ? ' pmx--calm' : ''}`}
      style={vars}
      role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}
    >
      <div className="pmx-backdrop" onClick={onBackdrop} aria-hidden="true" />
      <div
        ref={stageRef}
        className={`pmx-stage pmx-stage--${phase}`}
        data-dragged={dragged ? '1' : undefined}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
        onClickCapture={swallowClick}
      >
        {fmt === 'sheet' && <div className="pmx-grab" aria-hidden="true" />}
        <PromoCard {...cardProps} />
        {fmt === 'fullscreen' && showClose && (
          <button type="button" className="pmx-fullclose" onClick={() => close('x')} aria-label="Yopish">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" /></svg>
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
}

/* ───────────── Suzuvchi banner ───────────── */
function PromoFloating({ promo, onGone }) {
  const navigate = useNavigate();
  const calm = reduceMotion();
  const vars = animVars(promo, calm);
  const [phase, setPhase] = useState('in');
  const closing = useRef(false);
  const store = usePromoStore.getState;

  useEffect(() => {
    if (!store().counted[promo.id]) { store().count(promo.id); markSeen(promo); track(promo.id, 'shown'); }
    const t = setTimeout(() => setPhase('open'), vars._open);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const leave = (after) => {
    if (closing.current) return;
    closing.current = true;
    setPhase('out');
    setTimeout(() => { store().hide(promo.id); onGone(); after?.(); }, vars._close + 20);
  };
  return (
    <div className={`pmf pmf--${phase}${calm ? ' pmx--calm' : ''}`} style={vars}>
      <PromoBanner
        promo={promo} variant="floating"
        onAction={() => { if (closing.current) return; track(promo.id, 'click'); leave(() => openLink(promo.link || promo.buttons?.[0]?.link, navigate)); }}
        onClose={promo.showClose !== false ? () => { if (closing.current) return; tapHaptic(); track(promo.id, 'dismiss'); leave(); } : undefined}
      />
    </div>
  );
}

/* ───────────── Boshqaruvchi ───────────── */
export function PromoModals() {
  const t = useT();
  const location = useLocation();
  const path = location.pathname;
  const onHome = path === '/';
  const floatPath = path === '/' || path === '/market';
  const pathRef = useRef(path);
  pathRef.current = path; // router yo'li (window.location emas — HashRouter/MemoryRouter'da ham to'g'ri)
  const list = usePromoStore((s) => s.list);
  const hidden = usePromoStore((s) => s.hidden);
  const modalOpen = usePromoStore((s) => s.modalOpen);
  const modalShown = usePromoStore((s) => s.modalShown);
  const lastCloseAt = usePromoStore((s) => s.lastCloseAt);
  const [modal, setModal] = useState(null);
  const [floatReady, setFloatReady] = useState(false);
  const t0 = useRef(performance.now());
  const labelRef = useRef(t('installAppCta'));
  labelRef.current = t('installAppCta');

  // Hudud o'zgarsa reklama ro'yxati qayta olinadi (hududli oynalar — services/promoModals.js districtMatches)
  useEffect(() => watchPromoDistrict(), []);

  // Ro'yxatni bir marta olamiz (bosh sahifa yoki bozor ko'ringach)
  useEffect(() => {
    if (!floatPath || list) return undefined;
    const timer = setTimeout(() => { loadPromos({ label: labelRef.current }); }, START_DELAY);
    return () => clearTimeout(timer);
  }, [floatPath, list]);

  // MODAL: bosh sahifada, kechikishdan keyin, xalaqit beruvchi holat bo'lmasa
  const candidate = list && !modalShown
    ? list.find((p) => MODAL_FORMATS.includes(formatOf(p)) && !hidden[p.id])
    : null;
  useEffect(() => {
    if (!onHome || !candidate || modal) return undefined;
    let dead = false; let timer;
    const wait = Math.max(START_DELAY, num(candidate.delaySec, 2) * 1000) - (performance.now() - t0.current);
    const tryShow = async () => {
      if (dead) return;
      if (blockedReason(pathRef.current)) { timer = setTimeout(tryShow, POLL_MS); return; }
      await preloadImage(candidate.imageUrl ? promoImg(candidate.imageUrl) : '');
      if (dead) return;
      if (blockedReason(pathRef.current)) { timer = setTimeout(tryShow, POLL_MS); return; }
      usePromoStore.getState().openModal();
      setModal(candidate);
    };
    timer = setTimeout(tryShow, Math.max(0, wait));
    return () => { dead = true; clearTimeout(timer); };
  }, [onHome, candidate, modal]);

  // Boshqa sahifaga o'tilsa — ochiq modal jimgina yopiladi (holat saqlanadi)
  useEffect(() => {
    if (modal && !onHome) { usePromoStore.getState().hide(modal.id); usePromoStore.getState().closeModal(); setModal(null); }
  }, [onHome, modal]);

  const onModalDone = useCallback(() => {
    const m = modal;
    if (m) usePromoStore.getState().hide(m.id);
    usePromoStore.getState().closeModal();
    setModal(null);
  }, [modal]);

  // SUZUVCHI: modal yo'q paytda; modal ko'rsatilgan bo'lsa — yopilgandan keyin biroz kutib
  const floating = list?.find((p) => formatOf(p) === 'floating' && !hidden[p.id]) || null;
  useEffect(() => {
    setFloatReady(false);
    if (!floating || !floatPath || modalOpen || modal) return undefined;
    let dead = false; let timer;
    const since = Date.now() - lastCloseAt;
    const base = Math.max(START_DELAY, num(floating.delaySec, 2) * 1000) - (performance.now() - t0.current);
    const afterModal = lastCloseAt ? Math.max(0, FLOAT_AFTER_MODAL - since) : 0;
    const check = () => {
      if (dead) return;
      if (blockedReason(pathRef.current, { allowPaths: ['/', '/market'] })) { timer = setTimeout(check, POLL_MS); return; }
      setFloatReady(true);
    };
    timer = setTimeout(check, Math.max(0, base, afterModal));
    return () => { dead = true; clearTimeout(timer); };
  }, [floating, floatPath, modalOpen, modal, lastCloseAt]);

  return (
    <>
      {modal && <PromoModalView key={modal.key || modal.id} promo={modal} onDone={onModalDone} />}
      {floating && floatReady && floatPath && !modalOpen && !modal && (
        <PromoFloating key={floating.key || floating.id} promo={floating} onGone={() => setFloatReady(false)} />
      )}
    </>
  );
}
