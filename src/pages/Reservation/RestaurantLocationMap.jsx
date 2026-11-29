import { useState, useEffect, useRef } from 'react';
import { Icon } from '@/components/Icon';
import { api } from '@/api';
import { loadYmaps } from '@/lib/yandexMaps';
import { useT } from '@/i18n';
import { useModalBackClose } from '@/hooks/useModalBackClose';

/**
 * Restoran joylaşuvi — kiçik preview, bosilsa katta xarita.
 *
 * Formadan ALOHIDA sahifaga ŏtmaydi: bir xil komponent daraxti
 * içida overlay sifatida oçiladi, şuniñ uçun forma
 * maydonlari (ism, telefon, sana, vaqt) heç qaçon yŏqolmaydi.
 *
 * restaurant.lat/lng bŏlmasa — heç narsa çizilmaydi (xato
 * emas, şunçaki bŏlim kŏrinmaydi).
 */
export function RestaurantLocationMap({ restaurant }) {
  const t = useT();
  const [big, setBig] = useState(false);
  useModalBackClose(big, () => setBig(false));

  if (!restaurant?.lat || !restaurant?.lng) return null;

  return (
    <div className="resv-field">
      <label className="resv-field__label">{t('address')}</label>
      <MapBox
        lat={restaurant.lat}
        lng={restaurant.lng}
        name={restaurant.name}
        height={130}
        onExpand={() => setBig(true)}
        t={t}
      />

      {big && (
        <div className="resv-map-full" onClick={() => setBig(false)}>
          <div className="resv-map-full__head" onClick={(e) => e.stopPropagation()}>
            <span className="resv-map-full__title">{restaurant.name}</span>
            <button
              onClick={() => setBig(false)}
              className="resv-map-full__close"
              aria-label={t('close')}
            >
              <Icon name="x" size={20} color="var(--ink)" />
            </button>
          </div>
          <div className="resv-map-full__box" onClick={(e) => e.stopPropagation()}>
            <MapBox
              lat={restaurant.lat}
              lng={restaurant.lng}
              name={restaurant.name}
              height="100%"
              interactive
              t={t}
            />
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Yandex xaritaniñ ŏzi.
 *
 * Preview holatida bosilganda kattalaşadi (onExpand), ŏzi
 * suriladigan/kattalashadigan emas — çunki bu FIXED joylaşuv,
 * mijoz nuqta tanlamayapti, restoran qayerdaligini kŏrmoqda.
 * Fullscreen holatida esa zoom bilan aylaniş mumkin.
 */
function MapBox({ lat, lng, name, height, interactive = false, onExpand, t }) {
  const boxRef = useRef(null);
  const mapRef = useRef(null);
  const [status, setStatus] = useState('loading');   // loading | ready | error

  useEffect(() => {
    let dead = false;

    (async () => {
      try {
        const cfg = await api.getMapsConfig();
        if (dead) return;
        if (!cfg.enabled || !cfg.mapsKey) { setStatus('error'); return; }

        const ymaps = await loadYmaps(cfg.mapsKey);
        if (dead || !boxRef.current) return;

        const map = new ymaps.Map(boxRef.current, {
          center: [lat, lng],
          zoom: interactive ? 16 : 15,
          controls: interactive ? ['zoomControl'] : [],
        });
        // Preview'da imo-ishora kartani surmasin — faqat bosish
        // orqali katta xaritaga ŏtadi
        if (!interactive) {
          map.behaviors.disable(['scrollZoom', 'drag', 'multiTouch']);
        }
        map.geoObjects.add(new ymaps.Placemark([lat, lng], { hintContent: name }, {
          preset: 'islands#orangeDotIcon',
        }));
        mapRef.current = map;
        setStatus('ready');
      } catch {
        if (!dead) setStatus('error');
      }
    })();

    return () => {
      dead = true;
      mapRef.current?.destroy();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lat, lng, interactive]);

  /*
   * onExpand bŏlganda (preview) — xarita ŏzi drag/zoomga
   * boğlanmagan, şuniñ uçun ustiga şaffof <button> qŏyib
   * bosişni ushlaymiz. Fullscreen holatida (interactive) bunday
   * qatlam YŎQ — aks holda u xaritaniñ ŏz surish-kattalashtirish
   * imo-ishoralarini tŏsib qŏyardi.
   */
  return (
    <div className="resv-map-preview" style={{ height }}>
      <div ref={boxRef} className="resv-map-preview__box" />

      {status === 'loading' && (
        <div className="resv-map-preview__overlay">
          <span className="spinner spinner--sm" />
        </div>
      )}
      {status === 'error' && (
        <div className="resv-map-preview__overlay">
          <Icon name="pin" size={22} color="var(--muted)" />
        </div>
      )}

      {onExpand && (
        <button
          type="button"
          onClick={onExpand}
          className="resv-map-preview__tap"
          aria-label={t('zoomMapLabel')}
        >
          {status === 'ready' && (
            <span className="resv-map-preview__hint">{t('zoomInHint')}</span>
          )}
        </button>
      )}
    </div>
  );
}
