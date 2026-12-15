import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@/components/Icon';
import { useI18n } from '@/i18n';
import { useSheetDrag } from '@/hooks/useSheetDrag';
import { useDistrict, useDistrictMeta } from '@/store/district';
import { DISTRICT_SELECTOR_ENABLED, DISTRICT_AUTO_DETECT_ENABLED } from '@/lib/districtFlags';
import { requestDistrictCheck } from '@/hooks/useDistrictEngine';
import { api } from '@/api';
import './DistrictSelector.css';

/*
 * ═══ HEADER: TUMAN/SHAHAR TANLAGICHI ═══
 * Mavjud manzil tanlagichini ALMASHTIRMAYDI (u yetkazish manzili; bu — katalog hududi). Flag (VITE_DISTRICT_SELECTOR_ENABLED)
 * va server metama'lumoti bo'lmasa umuman chizilmaydi. Ro'yxat serverdan (/districts), faqat poligoni bor tumanlar.
 */
const STATUS_KEY = {
  denied: 'districtStatusDenied', no_permission: 'districtStatusNoPerm', low_accuracy: 'districtStatusLowAcc',
  outside: 'districtStatusOutside', uncertain: 'districtStatusUncertain', error: 'districtStatusError',
};

// Hali hech qaysi tuman tanlanmagan bo'lsa "oxirgi hudud saqlandi" noto'g'ri — "tanlang" deymiz
const NONE_KEY = { outside: 'districtNoneOutside', uncertain: 'districtNoneUncertain', low_accuracy: 'districtNoneLowAcc' };

const nameOf = (d, lang) => (d ? (d[lang] || d.uz || d.id) : '');
/*
 * Header uchun QISQA nom: "Pop tumani" → "Pop", "Чустский район" → "Чустский". Ro'yxatda to'liq nom qoladi.
 * Qisqartma boshqa hudud nomi bilan adashsa (Namangan tumani ↔ Namangan shahri) — to'liq nom qoldiriladi.
 */
const SHORT_SUFFIX = /\s+(tumani|тумани|район)$/i;
export function shortNameOf(d, lang, all = []) {
  const full = nameOf(d, lang);
  const base = full.replace(SHORT_SUFFIX, '').trim();
  if (!base || base === full) return full;
  const root = base.toLowerCase().slice(0, Math.min(6, base.length));
  const clash = all.some((o) => o && o.id !== d.id && nameOf(o, lang).toLowerCase().includes(root));
  return clash ? full : base;
}
const norm = (s) => String(s || '').toLowerCase().replace(/[ʻʼ'`‘’]/g, '');

export function DistrictChip() {
  const { t, lang } = useI18n();
  const meta = useDistrictMeta((s) => s.meta);
  const districts = useDistrictMeta((s) => s.districts);
  const activeId = useDistrict((s) => s.activeDistrictId);
  const mode = useDistrict((s) => s.selectionMode);
  const resolving = useDistrict((s) => s.isResolving);
  const [open, setOpen] = useState(false);
  if (!DISTRICT_SELECTOR_ENABLED || !meta) return null;
  const active = meta.supported.includes(activeId) ? districts.find((d) => d.id === activeId) : null;
  return (
    <>
      {/* Ixcham: faqat "Pop tumani ▼". Rejim (Avtomatik/Qo'lda) matni ko'rsatilmaydi — ekran o'qigichlar uchun aria-label'da */}
      <button
        type="button"
        className={`dsel-chip${resolving ? ' is-resolving' : ''}`}
        onClick={() => setOpen(true)}
        data-testid="district-chip"
        aria-haspopup="dialog"
        aria-label={active ? `${nameOf(active, lang)} · ${resolving ? t('districtDetecting') : (mode === 'manual' ? t('districtManual') : t('districtAuto'))}` : t('districtNotSelected')}
      >
        <Icon name="pin" size={14} color="var(--brand)" />
        <span className="dsel-chip__name">{active ? shortNameOf(active, lang, districts) : t('districtShort')}</span>
        <Icon name="chevronDown" size={13} color="var(--muted)" />
      </button>
      {open && <DistrictSheet onClose={() => setOpen(false)} />}
    </>
  );
}

export function DistrictSheet({ onClose }) {
  const { t, lang } = useI18n();
  const meta = useDistrictMeta((s) => s.meta);
  const districts = useDistrictMeta((s) => s.districts);
  const activeId = useDistrict((s) => s.activeDistrictId);
  const mode = useDistrict((s) => s.selectionMode);
  const status = useDistrict((s) => s.autoStatus);
  const resolving = useDistrict((s) => s.isResolving);
  const [q, setQ] = useState('');
  const { dragProps, overlayStyle } = useSheetDrag(onClose);
  const autoOn = DISTRICT_AUTO_DETECT_ENABLED && !!meta?.autoDetect?.enabled;

  const list = useMemo(() => {
    const ok = new Set(meta?.supported || []);
    const n = norm(q);
    return districts.filter((d) => ok.has(d.id)).filter((d) => !n || [d.uz, d.uzc, d.ru].some((x) => norm(x).includes(n)));
  }, [districts, meta, q]);
  const groups = [
    { key: 'city', title: t('districtCity'), items: list.filter((d) => d.group === 'city') },
    { key: 'district', title: t('districtDistricts'), items: list.filter((d) => d.group !== 'city') },
  ].filter((g) => g.items.length);

  const pick = (id) => { useDistrict.getState().selectManual(id); onClose(); };
  const detect = () => { useDistrict.getState().backToAuto(); requestDistrictCheck({ interactive: true }); };

  /*
   * createPortal → document.body. Oyna header ichidagi shisha (backdrop-filter) kapsuladan chiqarib chizilmasa, `position: fixed`
   * o'sha kapsulaga bog'lanib qoladi: iOS/Android'da oyna butun ekran o'rniga kapsula ichiga siqilib, tepada buzilib chiqardi.
   */
  return createPortal(
    <div onClick={onClose} className="sheet-overlay" style={{ zIndex: 100, ...overlayStyle }}>
      <div onClick={(e) => e.stopPropagation()} className="dsel-sheet" role="dialog" aria-label={t('districtTitle')} {...dragProps}>
        <div className="dsel-sheet__head">
          <div className="dsel-sheet__title">{t('districtTitle')}</div>
          <button type="button" onClick={onClose} aria-label={t('close')}><Icon name="x" size={20} color="var(--muted)" /></button>
        </div>
        <p className="dsel-sheet__hint">{t('districtHint')}</p>

        {autoOn && (
          <div className="dsel-sheet__auto">
            <button type="button" className="dsel-detect" onClick={detect} disabled={resolving} data-testid="district-detect">
              <Icon name="navigation" size={18} color="#2563EB" />
              <span>{resolving ? t('districtDetecting') : (mode === 'manual' ? t('districtBackToAuto') : t('districtDetect'))}</span>
            </button>
            {STATUS_KEY[status] && <div className="dsel-status" role="status">{t(!activeId && NONE_KEY[status] ? NONE_KEY[status] : STATUS_KEY[status])}</div>}
          </div>
        )}

        <input className="dsel-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('districtSearch')} aria-label={t('districtSearch')} />

        <div className="dsel-sheet__body">
          {groups.map((g) => (
            <div key={g.key} className="dsel-group">
              <div className="dsel-group__title">{g.title}</div>
              {g.items.map((d) => (
                <button key={d.id} type="button" onClick={() => pick(d.id)} className={`dsel-item ${d.id === activeId ? 'is-selected' : ''}`} aria-pressed={d.id === activeId}>
                  <span>{nameOf(d, lang)}</span>
                  {d.id === activeId && <Icon name="check" size={18} color="var(--brand)" />}
                </button>
              ))}
            </div>
          ))}
          {!groups.length && <div className="dsel-empty">{t('districtNoResults')}</div>}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/*
 * ═══ MANZIL ↔ TUMAN ESLATMASI ═══
 * Saqlangan yetkazish manzili O'ZGARTIRILMAYDI (CLAUDE.md 6-qoida). Faqat: GPS (avto rejim) mijozni bir tumanda aniqlagan,
 * tanlangan saqlangan manzil esa boshqa tumanda bo'lsa — kichik eslatma; bosilsa manzil tanlash oynasi ochiladi.
 * Manzil tumani serverdan bir marta aniqlanadi (xotirada kesh; koordinata hech qayerga yozilmaydi/log qilinmaydi).
 */
const addrDistrictCache = new Map();   // "lat,lng" (5 xona) → districtId | null
const HINT_DISMISS_KEY = 'lokma-district-hint-dismissed';

export function DistrictAddressHint({ address, onOpenAddresses }) {
  const { t, lang } = useI18n();
  const meta = useDistrictMeta((s) => s.meta);
  const districts = useDistrictMeta((s) => s.districts);
  const mode = useDistrict((s) => s.selectionMode);
  const here = useDistrict((s) => s.lastAutoDetectedDistrictId);
  const active = useDistrict((s) => s.activeDistrictId);
  const lat = Number(address?.lat); const lng = Number(address?.lng);
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0);
  const key = hasCoords ? `${lat.toFixed(5)},${lng.toFixed(5)}` : null;
  const enabled = DISTRICT_SELECTOR_ENABLED && DISTRICT_AUTO_DETECT_ENABLED && !!meta?.autoDetect?.enabled;
  const [addrDistrict, setAddrDistrict] = useState(() => (key && addrDistrictCache.has(key) ? addrDistrictCache.get(key) : undefined));
  const [dismissed, setDismissed] = useState(() => { try { return sessionStorage.getItem(HINT_DISMISS_KEY) || ''; } catch { return ''; } });

  useEffect(() => {
    if (!enabled || !key) { setAddrDistrict(undefined); return undefined; }
    if (addrDistrictCache.has(key)) { setAddrDistrict(addrDistrictCache.get(key)); return undefined; }
    let alive = true;
    api.resolveDistrict(lat, lng, { lang }).then((r) => {
      const id = r?.data?.matched ? r.data.districtId : null;   // noaniq/tashqarida — eslatma yo'q
      addrDistrictCache.set(key, id);
      if (alive) setAddrDistrict(id);
    }).catch(() => { /* jim — eslatma ko'rsatilmaydi */ });
    return () => { alive = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, key]);

  const pair = `${key}|${here}`;
  if (!enabled || mode !== 'auto' || !here || active !== here || !addrDistrict || addrDistrict === here || dismissed === pair) return null;
  const nm = (id) => nameOf(districts.find((d) => d.id === id), lang) || id;
  const dismiss = () => { setDismissed(pair); try { sessionStorage.setItem(HINT_DISMISS_KEY, pair); } catch { /* */ } };
  return (
    <div className="dsel-hint" role="status" data-testid="district-address-hint">
      <button type="button" className="dsel-hint__text" onClick={onOpenAddresses}>
        <Icon name="info" size={15} color="var(--brand)" />
        <span>{t('districtAddressMismatch', { addr: nm(addrDistrict), here: nm(here) })}</span>
      </button>
      <button type="button" className="dsel-hint__close" onClick={dismiss} aria-label={t('close')}>
        <Icon name="x" size={14} color="var(--muted)" />
      </button>
    </div>
  );
}

/*
 * ═══ ANIQLASH NATIJASI ESLATMASI (header ostida) ═══
 * Avtomatik aniqlash tuman qo'ya olmagan holatlar JIM qolmasin (mijoz "Tuman" yozuviga qarab nima bo'lganini bilmasdi):
 *   outside   — joylashuv xizmat hududidan tashqarida;
 *   uncertain — ikki tuman chegarasida (aniq bitta tumanni aytib bo'lmaydi).
 * Bosilsa — tumanlar ro'yxati ochiladi. X — shu sessiyada yopiladi. Ruxsat/GPS muammolari — LocationPrompt oynasida.
 */
const STATUS_HINT_DISMISS = 'lokma-district-status-dismissed';
export function DistrictStatusHint() {
  const { t } = useI18n();
  const meta = useDistrictMeta((s) => s.meta);
  const mode = useDistrict((s) => s.selectionMode);
  const status = useDistrict((s) => s.autoStatus);
  const resolving = useDistrict((s) => s.isResolving);
  const activeId = useDistrict((s) => s.activeDistrictId);
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(() => { try { return sessionStorage.getItem(STATUS_HINT_DISMISS) || ''; } catch { return ''; } });
  const enabled = DISTRICT_AUTO_DETECT_ENABLED && !!meta?.autoDetect?.enabled;
  const show = enabled && mode === 'auto' && !resolving && (status === 'outside' || status === 'uncertain') && dismissed !== status;
  if (!show && !open) return null;
  const key = status === 'outside'
    ? (activeId ? 'districtStatusOutside' : 'districtNoneOutside')
    : (activeId ? 'districtStatusUncertain' : 'districtNoneUncertain');
  const dismiss = () => { setDismissed(status); try { sessionStorage.setItem(STATUS_HINT_DISMISS, status); } catch { /* */ } };
  return (
    <>
      {show && (
        <div className="dsel-hint" role="status" data-testid="district-status-hint">
          <button type="button" className="dsel-hint__text" onClick={() => setOpen(true)}>
            <Icon name="info" size={15} color="var(--brand)" />
            <span>{t(key)}</span>
          </button>
          <button type="button" className="dsel-hint__close" onClick={dismiss} aria-label={t('close')}>
            <Icon name="x" size={14} color="var(--muted)" />
          </button>
        </div>
      )}
      {open && <DistrictSheet onClose={() => setOpen(false)} />}
    </>
  );
}
