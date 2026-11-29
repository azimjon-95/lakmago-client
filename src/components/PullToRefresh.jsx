import { useRef, useState, useCallback, useEffect } from 'react';

/*
 * ═══════════ SOZLAMALAR ═══════════
 *
 * START_SLOP — barmoq şunça px yurmagunça HEÇ NARSA
 *   bŏlmaydi. Bu tasodifan tegib ketişni tŏsadi va
 *   yŏnalişni aniqlaş uçun vaqt beradi. Ilgari bu yŏq
 *   edi: barmoq 1px siljişi bilanoq kŏrsatkiç çiqib,
 *   sahifa "yopişqoq" tuyulardi.
 *
 * THREŞOLD — yañilaş uçun kerakli TORTILGAN masofa
 *   (qarshilikdan keyiñi), ya'ni ataylab qiliñan harakat.
 */
const START_SLOP = 12;
const THRESHOLD = 64;
const MAX_PULL = 110;

/**
 * Barmoq masofasini tortilgan masofaga aylantiradi.
 *
 * ÇIZIQLI EMAS: boşida deyarli 1:1 (harakat "tirik"
 * tuyuladi), keyin borgan sari qattiqlaşadi va MAX_PULL ga
 * asimptotik yaqinlaşadi — xuddi rezina kabi.
 *
 * Ilgari oddiy `delta * 0.5` edi: oxirigaça bir xil yumşoq,
 * şuniñ uçun çegara qayerdaligi qŏlga bilinmasdi.
 */
function resist(distance) {
  return MAX_PULL * (1 - Math.exp(-distance / (MAX_PULL * 0.9)));
}

/**
 * Gorizontal siljiy oladigan ota-element bormi.
 *
 * Boş sahifada uçta gorizontal karusel bor (bannerlar,
 * kategoriyalar, taomlar). Ularni surganda vertikal tortiş
 * IŞGA TUŞMASLIGI kerak — ilgari tuşardi va karusel
 * qaltirab ketardi.
 */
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
 * Pastga tortib yangilash.
 *
 * Telegram Mini App'da disableVerticalSwipes() çaqirilgan
 * (lib/telegram.js) — ya'ni pastga tortiş ilovani yopmaydi va
 * bu işora bizniki. Şuniñ uçun uni haqiqiy ilovalardagidek
 * aniq qiliş bizniñ zimmamizda.
 */
export function PullToRefresh({ onRefresh, children, reload = true }) {
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [settling, setSettling] = useState(false);

  const wrap = useRef(null);
  const start = useRef(null);
  const axis = useRef(null);
  const active = useRef(false);
  const pullRef = useRef(0);

  const reset = useCallback(() => {
    start.current = null;
    axis.current = null;
    active.current = false;
  }, []);

  const setPullBoth = useCallback((v) => {
    pullRef.current = v;
    setPull(v);
  }, []);

  /*
   * Tiñlovçilar QŎLDA qŏşiladi, React propi orqali emas.
   *
   * Sabab: touchmove'da preventDefault çaqiriş kerak, buniñ
   * uçun listener { passive: false } bŏlişi shart. React'niñ
   * onTouchMove'i passiv qŏşiladi va u yerdagi preventDefault
   * brauzer tomonidan e'tiborsiz qoldiriladi.
   */
  useEffect(() => {
    const node = wrap.current;
    if (!node) return undefined;

    const onStart = (e) => {
      if (refreshing || e.touches.length !== 1) { reset(); return; }

      const top = window.scrollY ?? document.documentElement.scrollTop ?? 0;
      if (top > 0) { reset(); return; }

      if (insideHorizontalScroller(e.target, node)) { reset(); return; }

      const t = e.touches[0];
      start.current = { y: t.clientY, x: t.clientX };
      axis.current = null;
      active.current = false;
    };

    const onMove = (e) => {
      if (!start.current || refreshing) return;

      // Ikkinçi barmoq qŏşilsa (masshtablash) — bekor
      if (e.touches.length !== 1) { reset(); setPullBoth(0); return; }

      const t = e.touches[0];
      const dy = t.clientY - start.current.y;
      const dx = t.clientX - start.current.x;

      /*
       * YŎNALIŞNI QULFLASH.
       *
       * Birinçi START_SLOP px içida qaysi ŏq ustunligini
       * aniqlaymiz va gesture oxirigaça ŞUNDA qolamiz.
       * Aks holda diagonal harakatda kŏrsatkiç chiqib-ŏchib
       * turardi.
       */
      if (!axis.current) {
        if (Math.abs(dy) < START_SLOP && Math.abs(dx) < START_SLOP) return;
        axis.current = Math.abs(dy) > Math.abs(dx) * 1.2 ? 'v' : 'x';
        if (axis.current === 'x') { reset(); return; }
      }

      // Yuqoriga tortiş — bu oddiy scroll, aralaşmaymiz
      if (dy <= START_SLOP) {
        if (active.current) { setPullBoth(0); active.current = false; }
        return;
      }

      active.current = true;
      setPullBoth(resist(dy - START_SLOP));

      // Brauzer bu harakatni scroll/bounce deb hisoblamasin
      if (e.cancelable) e.preventDefault();
    };

    const onEnd = async () => {
      if (!start.current) return;
      const reached = active.current && pullRef.current >= THRESHOLD;
      reset();

      if (!reached) {
        setSettling(true);
        setPullBoth(0);
        setTimeout(() => setSettling(false), 260);
        return;
      }

      setRefreshing(true);
      setSettling(true);
      setPullBoth(THRESHOLD);

      try {
        await onRefresh?.();
      } catch {
        /* yangilash muvaffaqiyatsiz — pastda baribir yopamiz */
      }

      /*
       * TŎLIQ QAYTA YUKLASH.
       *
       * Telegram menyusidagi "Обновить страницу" aynan şuni
       * qiladi. Ma'lumotni qayta sŏraş yetarli emas — u faqat
       * sŏrovlarni yañilaydi, eski JS, keş va xotiradagi
       * holat qolib ketadi.
       */
      if (reload) {
        window.location.reload();
        return;
      }

      setRefreshing(false);
      setPullBoth(0);
      setTimeout(() => setSettling(false), 260);
    };

    const onCancel = () => {
      reset();
      setSettling(true);
      setPullBoth(0);
      setTimeout(() => setSettling(false), 260);
    };

    node.addEventListener('touchstart', onStart, { passive: true });
    node.addEventListener('touchmove', onMove, { passive: false });
    node.addEventListener('touchend', onEnd, { passive: true });
    node.addEventListener('touchcancel', onCancel, { passive: true });

    return () => {
      node.removeEventListener('touchstart', onStart);
      node.removeEventListener('touchmove', onMove);
      node.removeEventListener('touchend', onEnd);
      node.removeEventListener('touchcancel', onCancel);
    };
  }, [refreshing, onRefresh, reload, reset, setPullBoth]);

  const progress = Math.min(1, pull / THRESHOLD);
  const ready = progress >= 1;

  return (
    <div ref={wrap} style={{ position: 'relative' }}>
      <div className="ptr-indicator" style={{ height: pull }}>
        <LokmaLoader progress={progress} spinning={refreshing} ready={ready} />
      </div>

      <div
        style={{
          /*
           * transform FAQAT tortiş paytida.
           *
           * Doim qŏyilsa (hatto translateY(0) bŏlsa ham) bu
           * element position:fixed bolalar uçun yañi
           * "containing block" yaratadi va barça modallar
           * butun ekraña emas, şu konteynerga nisbatan
           * joylaşadi — natijada ular kŏrinmay, faqat qora
           * fon qolardi.
           */
          transform: pull > 0 ? `translateY(${pull}px)` : undefined,
          transition: settling ? 'transform 0.26s cubic-bezier(0.22, 1, 0.36, 1)' : 'none',
          willChange: pull > 0 ? 'transform' : undefined,
        }}
      >
        {children}
      </div>
    </div>
  );
}

/**
 * LokmaGo kŏrsatkichi.
 *
 * Tortilayotganda: halqa progressga qarab tŏladi, vilka-pichoq
 * asta kŏrinadi. Çegaraga yetganda belgi "sakraydi" — qŏlga
 * bilinadigan tasdiq, matn ŏqiş şart emas.
 * Yañilanayotganda: halqa aylanadi.
 *
 * SVG tanlandi, GIF/Lottie emas: 1 KB dan kam, har ŏlçamda
 * aniq, rañi CSS ŏzgaruvçisidan keladi va qŏşimça
 * kutubxona talab qilmaydi.
 */
function LokmaLoader({ progress, spinning, ready }) {
  const R = 13;
  const C = 2 * Math.PI * R;

  return (
    <div
      className={`ptr-loader${spinning ? ' is-spinning' : ''}${ready && !spinning ? ' is-ready' : ''}`}
      style={{ opacity: Math.min(1, 0.25 + progress * 0.75) }}
    >
      <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
        <circle cx="16" cy="16" r={R} fill="none" stroke="var(--line)" strokeWidth="2.5" />

        {/* Tŏlayotgan yoy — tortilgan masofaga mos */}
        <circle
          className="ptr-loader__arc"
          cx="16" cy="16" r={R}
          fill="none"
          stroke="var(--brand)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={spinning ? C * 0.72 : C * (1 - progress)}
          transform="rotate(-90 16 16)"
        />

        {/* Vilka va piçoq — LokmaGo belgisi */}
        <g
          stroke="var(--brand)"
          strokeWidth="1.6"
          strokeLinecap="round"
          fill="none"
          opacity={spinning ? 1 : progress}
        >
          <path d="M12.4 10.6v3.1" />
          <path d="M14.3 10.6v3.1" />
          <path d="M13.35 13.7v7.7" />
          <path d="M19.2 10.6c1.15 1.5 1.15 3.6 0 5.1v5.7" />
        </g>
      </svg>
    </div>
  );
}
