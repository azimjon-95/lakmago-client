import './cards/RestaurantBannerFallback.css';

/*
 * ═══════════════════════════════════════════════════════════
 * RESTORAN BANNERI — RASM YŎQ / HALI YUKLANMAGAN HOLAT
 * ═══════════════════════════════════════════════════════════
 *
 * Işlatiladigan ikki joy:
 *   • RestaurantCard.jsx  — boş sahifadagi restoran kartasi
 *   • DishPhoto.jsx (RestaurantBanner) — restoran sahifasi hero
 *
 * BITTA KOMPONENT, IKKI JOY. Ilgari har biri ŏziça (bittasi
 * şunçaki nom, ikkinçisi şunçaki xira ikonka) kŏrsatardi.
 * Endi ikkalasi ham bir xil, brendga mos kŏrinişni kŏrsatadi —
 * qoğoz fon, diagonal takrorlanuvçi nom, uçib yuruvçi
 * yulduzchalar.
 *
 * TŎLIQ IZOLYATSIYA: bu yerdagi barça CSS klasslari `rbfb`
 * prefiksi bilan boşlanadi (RestaurantBannerFallback) va faqat
 * şu komponentda ishlatiladi. Boşqa fayllarga tegilmagan.
 */

// Har biriniñ joyi, ŏlçami va vaqti qŏlda tanlañan —
// tasodifiy emas, "tarqoq, lekin tartibli" kŏriniş uchun.
const SPARKLES = [
  { top: '12%', left: '14%', size: 7, delay: '0s', duration: '3.2s' },
  { top: '68%', left: '9%', size: 5, delay: '0.7s', duration: '2.6s' },
  { top: '22%', left: '80%', size: 9, delay: '1.3s', duration: '3.6s' },
  { top: '76%', left: '72%', size: 6, delay: '1.9s', duration: '2.9s' },
  { top: '46%', left: '46%', size: 5, delay: '0.3s', duration: '3.1s' },
  { top: '86%', left: '32%', size: 7, delay: '2.3s', duration: '2.8s' },
];

/*
 * Bitta qatorlik matnni banner eniga yetarliça tŏldiriş uçun
 * neça marta takrorlaş kerakligini hisoblaydi. Nom uzun bŏlsa
 * kamroq, qisqa bŏlsa kŏproq marta takrorlanadi — natijada har
 * doim qator tŏla kŏrinadi, na bŏş joy qoladi, na ortiqça
 * uzun matn hisoblanadi.
 */
function buildWatermarkLine(name) {
  const safe = (name || 'LokmaGo').trim().toUpperCase();
  const repeatCount = Math.max(4, Math.ceil(40 / Math.max(safe.length, 4)));
  return `${Array.from({ length: repeatCount }, () => safe).join('  •  ')}  •  `;
}

export function RestaurantBannerFallback({ name }) {
  const line = buildWatermarkLine(name);

  return (
    <div className="rbfb" aria-hidden="true">
      <div className="rbfb__watermark">
        {[0, 1, 2, 3, 4].map((row) => (
          // Toq qatorlar biroz çapga siljitilgan — tekis "tŏr"
          // emas, qŏlda yozilgandek tabiiy kŏriniş uçun
          <div key={row} className="rbfb__row" style={row % 2 ? { marginLeft: '-6%' } : undefined}>
            {line}
          </div>
        ))}
      </div>

      <div className="rbfb__sparkles">
        {SPARKLES.map((s, i) => (
          <span
            key={i}
            className="rbfb__spark"
            style={{
              top: s.top,
              left: s.left,
              width: s.size,
              height: s.size,
              animationDelay: s.delay,
              animationDuration: s.duration,
            }}
          />
        ))}
      </div>
    </div>
  );
}
