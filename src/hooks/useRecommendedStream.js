import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '@/api';
import { useOpenPartition } from '@/hooks/useOpenStatus';
import { drainPool, tailOf } from '@/lib/mixDishes';

/*
 * ═══════════════════════════════════════════════════════════
 * «TAVSIYA QILAMIZ» — ÇEKSIZ GORIZONTAL TASMA
 * ═══════════════════════════════════════════════════════════
 *
 * Qator AVVALGIDEK oçiladi (bosh sahifa tanlagan 20 taom). Mijoz
 * oxiriga yaqinlaşganda davomi jimgina qŏşib boriladi — oxir-oqibat
 * barça restoranlarniñ barça taomlari kŏrinadi.
 *
 * ─── QAYERDAN ───
 *   1-qadam: boş sahifa ALLAQAÇON yuklagan, lekin qatorga
 *            siğmagan taomlar (birinchi sahifa 50 ta, qatorda 20).
 *            Tarmoq sŏrovi YŎQ — darhol.
 *   2-qadam: /dishes/all?discounted=0 niñ keyiñi sahifalari.
 *
 * ─── CURSOR ───
 * Asosiy yŏl: serverniñ adolatli rejimi (fair=1) bergan
 * `fair|{seed}|{offset}` cursor'i — tartibni server biladi, mijoz
 * uni qayta yasay OLMAYDI (createdAt bŏyiça emas).
 *
 * Eski server (VPS yañilanmagunça) fair'ni bilmaydi va nextCursor'ni
 * FAQAT createdAt bilan beradi — bir xil vaqtli (import qiliñan)
 * taomlar tuşib qolardi. Şu holda cursor sahifaniñ oxirgi
 * taomidan `createdAt|_id` qilib tiklanadi: server bu formatni
 * qabul qiladi va teñlikda _id bŏyiça davom etadi.
 * (Avvalgi izohdagi "server cursor'i createdAt|_id" degan gap
 * notŏğri edi — server uni faqat QABUL qilardi, bermasdi.)
 *
 * ─── "MIJOZ SEZMASIN" ───
 * IntersectionObserver oxiridan ~900px (3-4 karta) OLDIN işga
 * tuşadi — keyiñi tŏplam mijoz oxiriga yetmasdan tayyor bŏladi.
 * Qator qayta çizilmaydi: faqat oxiriga yañi kartalar qŏşiladi,
 * mavjudlariniñ key'i va joyi ŏzgarmaydi (scroll sakramaydi).
 *
 * ─── XAVFSIZLIK ───
 *   • Bir vaqtda faqat BITTA sŏrov (loadingRef).
 *   • Kategoriya ŏzgarsa yoki sahifa yañilansa — eski sŏrov bekor
 *     qilinadi va uniñ keçikkan javobi e'tiborsiz qoldiriladi
 *     (generation hisoblagiçi).
 *   • Takror taom çiqmaydi: qatorda bor id'lar ŏtkazib yuboriladi.
 *   • Xato bŏlsa — oşib boruvçi pauza bilan qayta urinadi, faqat
 *     mijoz oxirida turgan bŏlsa (bekorga server yuklanmaydi).
 *   • Background refetch (oyna fokusi) qatorni TOZALAMAYDI — aks
 *     holda mijoz aylantirib turganda kartalar yŏqolib qolardi.
 *     Faqat kategoriya yoki pastga tortib yañilaş tozalaydi.
 */

const PAGE_SIZE = 30;
const PRELOAD_PX = 900;

const idOf = (d) => String(d?.id || d?._id || '');

/** Server sahifasiniñ oxirgi taomidan keyiñi cursor (server formati). */
function cursorAfter(page) {
  const last = page[page.length - 1];
  const id = last?._id || last?.id;
  const at = last?.createdAt ? new Date(last.createdAt) : null;
  if (!id || !at || Number.isNaN(at.getTime())) return null;
  return `${at.toISOString()}|${String(id)}`;
}

/**
 * @param {object} p
 * @param {boolean} p.enabled   — birinçi sahifa yuklañan va qator kŏrinadi
 * @param {Array}   p.firstPage — boş sahifa yuklagan xom sahifa (server tartibida)
 * @param {Array}   p.shown     — qatorda hozir kŏrinayotgan 20 taom
 * @param {(d) => boolean} p.accept — qatorga tuşişi mumkinmi (chegirmasiz, kategoriya)
 * @param {string}  p.category  — ŏzgarsa tasma boşidan boşlanadi
 * @param {number}  p.resetKey  — pastga tortib yañilaşda oşiriladi
 * @param {number}  p.seed      — aralaştiriş uruği
 */
export function useRecommendedStream({
  enabled, firstPage, shown, accept, category, resetKey, seed,
  firstCursor = null, firstHasMore = false,
}) {
  const [extra, setExtra] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [tick, setTick] = useState(0);

  const rowRef = useRef(null);
  const sentinelRef = useRef(null);

  const genRef = useRef(0);
  const cursorRef = useRef(undefined); // undefined — hali boshlanmagan
  const seenRef = useRef(new Set());
  // Kutiş havzasi — bitta restoranniñ ortiqçasi keyiñi sahifa
  // bilan aralaşişini kutadi (lib/mixDishes.js)
  const poolRef = useRef({ open: [], closed: [], tail: [] });
  const loadingRef = useRef(false);
  const visibleRef = useRef(false);
  const failsRef = useRef(0);
  const abortRef = useRef(null);
  const retryRef = useRef(null);

  // Har renderda yangilanadi — eskirgan qiymat ishlatilmasin
  const live = useRef({});
  live.current = { firstPage, shown, accept, category, seed, firstCursor, firstHasMore };

  const reset = useCallback(() => {
    genRef.current += 1;
    abortRef.current?.abort();
    clearTimeout(retryRef.current);
    cursorRef.current = undefined;
    seenRef.current = new Set();
    poolRef.current = { open: [], closed: [], tail: [] };
    loadingRef.current = false;
    failsRef.current = 0;
    /*
     * "Mijoz oxirida turibdi" degan eski ma'lumot ham tozalanadi —
     * aks holda kategoriya almaşişi bilan yañi kategoriya taomlari
     * sŏralmasdan oqib kela boshlardi. Qator boşiga qaytadi:
     * observer haqiqiy holatni qayta aytadi.
     */
    visibleRef.current = false;
    if (rowRef.current) rowRef.current.scrollLeft = 0;
    setExtra([]);
    setLoading(false);
    setHasMore(true);
  }, []);

  // Kategoriya yoki qŏlda yañilaş — boşidan
  useEffect(() => { reset(); }, [category, resetKey, reset]);

  const loadMore = useCallback(async () => {
    if (!enabled || loadingRef.current) return;
    const { firstPage: page, shown: visible, accept: ok, category: cat, seed: sd } = live.current;

    // ─── 1-qadam: allaqachon yuklangan qoldiq, tarmoqsiz ───
    if (cursorRef.current === undefined) {
      const seen = new Set(visible.map(idOf));
      const leftovers = page.filter((d) => ok(d) && !seen.has(idOf(d)));
      leftovers.forEach((d) => seen.add(idOf(d)));
      seenRef.current = seen;
      // Davomi eski 20 talik qator oxiridan uzluksiz aralashsin
      poolRef.current.tail = tailOf(visible);
      const { firstCursor: fc, firstHasMore: fh } = live.current;
      // Yañi server: fair|… yoki createdAt|_id — ŏzi tŏğri.
      // Eski server: faqat sana — cursor taomdan tiklanadi.
      cursorRef.current = fc && fh ? (fc.includes('|') ? fc : cursorAfter(page)) : null;
      setHasMore(Boolean(cursorRef.current));
      const out = drainPool(poolRef.current, leftovers, sd, !cursorRef.current);
      if (out.length) setExtra(out);
      setTick((n) => n + 1);
      return;
    }

    if (!cursorRef.current) return; // hammasi kŏrsatildi

    // ─── 2-qadam: keyiñi sahifa serverdan ───
    const gen = genRef.current;
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    loadingRef.current = true;
    setLoading(true);

    try {
      const res = await api.getDishesFeed({
        discounted: false, category: cat, limit: PAGE_SIZE, cursor: cursorRef.current, fair: true, signal: ctrl.signal,
      });
      if (gen !== genRef.current) return; // eskirgan javob

      const items = Array.isArray(res?.items) ? res.items : [];
      const next = res?.hasMore && res?.nextCursor ? res.nextCursor : null;
      // Server cursor'ni ilgari surmasa — cheksiz aylanib qolmasin
      cursorRef.current = next && next !== cursorRef.current ? next : null;

      const fresh = items.filter((d) => ok(d) && !seenRef.current.has(idOf(d)));
      fresh.forEach((d) => seenRef.current.add(idOf(d)));
      failsRef.current = 0;

      const out = drainPool(poolRef.current, fresh, sd + seenRef.current.size, !cursorRef.current);
      if (out.length) setExtra((prev) => prev.concat(out));
      setHasMore(Boolean(cursorRef.current));
      setTick((n) => n + 1);
    } catch (e) {
      if (e?.name === 'AbortError' || gen !== genRef.current) return;
      failsRef.current += 1;
      const delay = Math.min(30_000, 1500 * 2 ** failsRef.current);
      clearTimeout(retryRef.current);
      retryRef.current = setTimeout(() => {
        if (visibleRef.current) loadMoreRef.current();
      }, delay);
    } finally {
      if (gen === genRef.current) {
        loadingRef.current = false;
        setLoading(false);
      }
    }
  }, [enabled]);

  const loadMoreRef = useRef(loadMore);
  loadMoreRef.current = loadMore;

  /*
   * Tŏplam qŏşilgaç mijoz hali ham oxirga yaqin bŏlsa (tŏplam
   * kiçik bŏlib çiqsa, yoki hammasi filtrdan ŏtmagan bŏlsa) —
   * observer qayta işlamaydi (kesishuv ŏzgarmadi), şuniñ uçun
   * şu yerda davom ettiramiz.
   */
  useEffect(() => {
    if (tick && visibleRef.current && hasMore) loadMoreRef.current();
  }, [tick, hasMore]);

  // Oxiriga yaqinlashishni kuzatish
  useEffect(() => {
    const row = rowRef.current;
    const el = sentinelRef.current;
    if (!enabled || !row || !el) return undefined;

    if (typeof IntersectionObserver === 'function') {
      const io = new IntersectionObserver(([entry]) => {
        visibleRef.current = entry.isIntersecting;
        if (entry.isIntersecting) loadMoreRef.current();
      }, { root: row, rootMargin: `0px ${PRELOAD_PX}px 0px 0px`, threshold: 0 });
      io.observe(el);
      return () => io.disconnect();
    }

    // Juda eski WebView — oddiy scroll bilan
    const onScroll = () => {
      const near = row.scrollLeft + row.clientWidth >= row.scrollWidth - PRELOAD_PX;
      visibleRef.current = near;
      if (near) loadMoreRef.current();
    };
    row.addEventListener('scroll', onScroll, { passive: true });
    return () => row.removeEventListener('scroll', onScroll);
  }, [enabled]);

  // Sahifadan çiqilganda — sŏrov va taymer tŏxtatiladi
  useEffect(() => () => {
    genRef.current += 1;
    abortRef.current?.abort();
    clearTimeout(retryRef.current);
  }, []);

  /*
   * Background refetch qatordagi 20 taomni almaştirsa, ŏşa taom
   * davomida ham bŏlişi mumkin — ekranda ikki marta chiqmasin.
   */
  const extraVisible = useMemo(() => {
    const s = new Set(shown.map(idOf));
    return extra.filter((d) => !s.has(idOf(d)));
  }, [extra, shown]);

  const { closedIds } = useOpenPartition(extraVisible);

  return { extra: extraVisible, closedIds, loading, hasMore, rowRef, sentinelRef };
}
