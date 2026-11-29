import { useEffect, useState } from 'react';
import { LocationPermission } from './LocationPermission';
import { AddressDetails } from './AddressDetails';
import { MapAddressPicker } from './MapAddressPicker';
import { useModalBackClose } from '@/hooks/useModalBackClose';
import { api } from '@/api';
import { loadYmaps } from '@/lib/yandexMaps';
import './AddressFlow.css';

/*
 * ═══════════════════════════════════════════════════════════
 * MANZIL QŎŞIŞ OQIMI
 * ═══════════════════════════════════════════════════════════
 *
 *   permission ──(aniq joy)───────────────► details
 *        │     ──(taxminiy joy)──► map ───► details
 *        └────(qŏlda)────────────► map ───► details
 *
 * SODDALAŞTIRILDI: avval "qŏlda" tugmasi alohida QIDIRUV
 * sahifasiga olib borardi, u yerdan esa yana xaritaga. Mijoz
 * uçun bu ortiqça qadam edi: matn bŏyiça qidiruv kŏpinça
 * uyni topolmasdi (ayniqsa mahallalarda) va baribir xaritaga
 * ŏtişga tŏğri kelardi. Endi tŏğridan-tŏğri xarita.
 *
 * TAXMINIY JOY: geolokatsiya faqat taxminan aniqlasa (masalan
 * Wi-Fi bŏyiça 500 m), mijoz tŏğridan-tŏğri tafsilotlarga
 * emas, XARITAGA ŏtadi — igna ŏşa joyda, mijoz uni uyiga
 * suradi. Aks holda kuryer notŏğri manzilga borardi.
 */
export function AddressFlow({ onSave, onClose, startStep = 'permission' }) {
  // Eski 'search' qadami endi xaritaga yŏnaltiriladi
  const [step, setStep] = useState(startStep === 'search' ? 'map' : startStep);
  const [location, setLocation] = useState(null);
  // Xarita qaysi nuqtadan boşlansin (taxminiy joy yoki tahrirlaş)
  const [mapStart, setMapStart] = useState(null);

  /*
   * ═══ XARITANI OLDINDAN ISINITIŞ ═══
   *
   * MUAMMO: mijoz "Kartadan tanlañ" bosgaç, ekranda bŏş
   * aylanuvçi belgi uzoq turardi. Sabab — ketma-ket iş:
   *   1) ŎZ SERVERIMIZDAN mapsKey sŏraladi;
   *   2) ŞUNDAN KEYIN Yandex'niñ oğir JS skripti yuklanadi
   *      (tashqi, sekin tarmoqda ayniqsa sezilarli);
   *   3) şundan keyiñina xarita çizila boshlaydi.
   * Bu iş FAQAT mijoz xarita bosqiçiga YETGANDA boshlanardi.
   *
   * YEÇIM: şu ikki qadam (server sŏrovi + Yandex skripti) OQIM
   * oçilişi bilan — ruxsat ekranida, mijoz hali "Kartadan
   * tanlañ"ni kŏrmasdan — FONDA boshlanadi. Xarita bosqiçiga
   * yetganda skript kŏpinça allaqaçon tayyor yoki deyarli
   * tayyor bŏladi.
   *
   * Xato jimgina yutiladi: haqiqiy xato xabari MapAddressPicker
   * ŏzi xarita bosqiçida (mijozga kŏrinadigan joyda) kŏrsatadi
   * — bu yerda faqat tezlik uçun oldindan urinish.
   *
   * getMapsConfig keşlañan (api/index.js) — RestaurantLocationMap
   * (bron xaritasi) ham şu keşdan foydalanadi, qŏşimça sŏrov
   * yubormaydi.
   */
  useEffect(() => {
    api.getMapsConfig()
      .then((cfg) => { if (cfg?.enabled && cfg?.mapsKey) loadYmaps(cfg.mapsKey); })
      .catch(() => {});
  }, []);

  const toDetails = (loc) => {
    setLocation(loc);
    setStep('details');
  };

  const toMap = (start = null) => {
    setMapStart(start);
    setStep('map');
  };

  const handleSave = (address) => {
    onSave(address);
    onClose();
  };

  /*
   * Orqaga tugmasi bosilganda — ŏz IÇIDAGI navigatsiya
   * mantiği bilan bir xil: xarita bosqiçida oldiñi (ruxsat)
   * bosqiçga, tafsilotlar bosqiçida xaritaga qaytadi. Faqat
   * EÑ BOŞIDA (ruxsat bosqiçi) butun oqim yopiladi — xuddi
   * şu bosqiçniñ ŏz "Yopiş" tugmasi (onClose) bilan bir xil.
   */
  const handleBack = () => {
    if (step === 'map') { setStep('permission'); return; }
    if (step === 'details' && location) { toMap({ lat: location.lat, lng: location.lng }); return; }
    onClose();
  };
  useModalBackClose(true, handleBack);

  return (
    <div className="addrflow-overlay">
      {step === 'permission' && (
        <LocationPermission
          onDetected={toDetails}
          onApproximate={(pos) => toMap(pos)}
          onManual={() => toMap(null)}
          onClose={onClose}
        />
      )}

      {step === 'map' && (
        <MapAddressPicker
          start={mapStart}
          onPick={toDetails}
          onBack={() => setStep('permission')}
        />
      )}

      {step === 'details' && location && (
        <AddressDetails
          location={location}
          onSave={handleSave}
          // Orqaga — xaritaga, tanlañan nuqtadan davom etadi
          onBack={() => toMap({ lat: location.lat, lng: location.lng })}
        />
      )}
    </div>
  );
}
