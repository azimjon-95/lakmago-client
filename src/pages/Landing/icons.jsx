/*
 * Landing ikonka va illyustratsiyalari — bitta tizim:
 *  • yorug'lik yuqori-chapdan, bir xil to'q sariq gradient (#FFB25C → #FF6A00), bir xil soya;
 *  • glif ikonkalar 24×24, "duotone" (asosiy shakl gradient + oq/ochiq detal);
 *  • illyustratsiyalar bir xil palitra va bir xil pastki soya bilan.
 * Gradientlar <LandingDefs/> da bir marta e'lon qilinadi (sahifada bitta). Hammasi aria-hidden.
 */
const ico = { width: '1em', height: '1em', viewBox: '0 0 24 24', 'aria-hidden': true, focusable: 'false' };
const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' };

export function LandingDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="lg-or" x1="0" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor="#FFB25C" />
          <stop offset="1" stopColor="#FF6A00" />
        </linearGradient>
        <linearGradient id="lg-or-deep" x1="0" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor="#FF8A2A" />
          <stop offset="1" stopColor="#E04E00" />
        </linearGradient>
        <linearGradient id="lg-dark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4A3A31" />
          <stop offset="1" stopColor="#1C1410" />
        </linearGradient>
        <linearGradient id="lg-metal" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#3B302B" />
          <stop offset="0.35" stopColor="#6B5D55" />
          <stop offset="1" stopColor="#2A211D" />
        </linearGradient>
        <linearGradient id="lg-screen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3A2D25" />
          <stop offset="1" stopColor="#211813" />
        </linearGradient>
        <linearGradient id="lg-bun" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFB14A" />
          <stop offset="1" stopColor="#E07A12" />
        </linearGradient>
        <radialGradient id="lg-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FF8A2A" stopOpacity="0.45" />
          <stop offset="1" stopColor="#FF8A2A" stopOpacity="0" />
        </radialGradient>
      </defs>
    </svg>
  );
}

/* ───────── glif ikonkalar (plitka ichida: .lnd-ico) ───────── */
export const IcBolt = (p) => (
  <svg {...ico} {...p}>
    <path fill="url(#lg-or)" d="M13.6 1.8 4.4 13.4c-.4.5 0 1.2.6 1.2h5.6l-1.4 7.1c-.1.7.8 1.1 1.2.5l9.2-11.6c.4-.5 0-1.2-.6-1.2h-5.6l1.4-7.1c.1-.7-.8-1.1-1.2-.5z" />
    <path fill="#fff" opacity=".45" d="M12.2 4.6 7 11.2h2.2z" />
  </svg>
);
export const IcShield = (p) => (
  <svg {...ico} {...p}>
    <path fill="url(#lg-or)" d="M12 1.8 4.2 4.6c-.5.2-.8.6-.8 1.1v5.6c0 5 3.4 9.4 8.2 10.8.3.1.5.1.8 0 4.8-1.4 8.2-5.8 8.2-10.8V5.7c0-.5-.3-.9-.8-1.1z" />
    <path fill="#fff" opacity=".22" d="M12 3.6 5.2 6v5.3c0 1.6.4 3.1 1.1 4.4L12 3.6z" />
    <path fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" d="m8.2 12.2 2.6 2.6 5-5.4" />
  </svg>
);
export const IcPin = (p) => (
  <svg {...ico} {...p}>
    <path fill="url(#lg-or)" d="M12 1.6c-4.4 0-8 3.4-8 7.8 0 5.6 6.3 11.6 7.3 12.6.4.4 1 .4 1.4 0 1-1 7.3-7 7.3-12.6 0-4.4-3.6-7.8-8-7.8z" />
    <circle cx="12" cy="9.4" r="3.2" fill="#fff" />
    <path fill="#fff" opacity=".25" d="M6 8.6C6.4 5.6 8.8 3.4 12 3.3c-2.4 1-4.3 3-4.8 5.6z" />
  </svg>
);
export const IcGift = (p) => (
  <svg {...ico} {...p}>
    <rect x="3.6" y="11" width="16.8" height="10.4" rx="2" fill="url(#lg-or)" />
    <rect x="2.4" y="7.2" width="19.2" height="4.8" rx="1.6" fill="url(#lg-or-deep)" />
    <rect x="10.6" y="7.2" width="2.8" height="14.2" fill="#fff" opacity=".9" />
    <path fill="url(#lg-or-deep)" d="M12 7.2c-1-2.6-3.4-4.6-5.2-3.6-1.4.8-.8 3.2 1.4 3.6zm0 0c1-2.6 3.4-4.6 5.2-3.6 1.4.8.8 3.2-1.4 3.6z" />
  </svg>
);
export const IcDish = (p) => (
  <svg {...ico} {...p}>
    <path fill="url(#lg-or)" d="M3.6 16.4C3.6 11.5 7.4 7.6 12 7.6s8.4 3.9 8.4 8.8z" />
    <path fill="#fff" opacity=".3" d="M6.2 13.6c.8-2.2 2.8-3.8 5.2-4-1.8.9-3.2 2.4-3.8 4.2z" />
    <rect x="2" y="16.4" width="20" height="2.6" rx="1.3" fill="url(#lg-or-deep)" />
    <circle cx="12" cy="6.2" r="1.6" fill="url(#lg-or-deep)" />
  </svg>
);
export const IcBasket = (p) => (
  <svg {...ico} {...p}>
    <path fill="url(#lg-or)" d="M2.6 9.4h18.8l-2 10.4c-.2 1-1 1.6-2 1.6H6.6c-1 0-1.8-.6-2-1.6z" />
    <path fill="none" stroke="url(#lg-or-deep)" strokeWidth="2" strokeLinecap="round" d="M7.4 9.4 10.6 3.6M16.6 9.4 13.4 3.6" />
    <path fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" d="M8.6 13v4.4M12 13v4.4M15.4 13v4.4" />
  </svg>
);
export const IcRings = (p) => (
  <svg {...ico} {...p}>
    <circle cx="9" cy="14" r="5.6" fill="none" stroke="url(#lg-or)" strokeWidth="2.4" />
    <circle cx="15" cy="14" r="5.6" fill="none" stroke="url(#lg-or-deep)" strokeWidth="2.4" />
    <path fill="url(#lg-or)" d="m15 2.8 2.2 2.6-2.2 2.6-2.2-2.6z" />
  </svg>
);
export const IcArea = (p) => (
  <svg {...ico} {...p}>
    <ellipse cx="12" cy="19" rx="9" ry="3" fill="none" stroke="url(#lg-or)" strokeWidth="1.8" opacity=".7" />
    <path fill="url(#lg-or)" d="M12 2c-3.4 0-6 2.6-6 6 0 4.2 4.6 8.6 5.4 9.4.3.3.9.3 1.2 0 .8-.8 5.4-5.2 5.4-9.4 0-3.4-2.6-6-6-6z" />
    <circle cx="12" cy="8" r="2.4" fill="#fff" />
  </svg>
);
export const IcStore = (p) => (
  <svg {...ico} {...p}>
    <rect x="4" y="10.4" width="16" height="10.8" rx="1.6" fill="url(#lg-or)" />
    <rect x="9.6" y="14" width="4.8" height="7.2" rx="1" fill="#fff" />
    <path fill="url(#lg-or-deep)" d="M3 5.2 4.6 2.8h14.8L21 5.2v2.4c0 1.4-1.1 2.6-2.5 2.6S16 9 16 7.6c0 1.4-1.8 2.6-4 2.6S8 9 8 7.6c0 1.4-1.1 2.6-2.5 2.6S3 9 3 7.6z" />
  </svg>
);

export const IcArrow = (p) => (<svg {...ico} {...p} {...line}><path d="M5 12h14M13 6l6 6-6 6" /></svg>);
export const IcChevron = (p) => (<svg {...ico} {...p} {...line}><path d="m6 9 6 6 6-6" /></svg>);
export const IcChevronR = (p) => (<svg {...ico} {...p} {...line}><path d="m9 6 6 6-6 6" /></svg>);
export const IcDownload = (p) => (<svg {...ico} {...p} {...line}><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" /></svg>);
export const IcMenu = (p) => (<svg {...ico} {...p} {...line}><path d="M4 7h16M4 12h16M4 17h16" /></svg>);
export const IcClose = (p) => (<svg {...ico} {...p} {...line}><path d="m6 6 12 12M18 6 6 18" /></svg>);
export const IcGlobe = (p) => (
  <svg {...ico} {...p} {...line} strokeWidth="1.7">
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18" />
  </svg>
);

/* ───────── brend belgilari (do'kon tugmalari) ───────── */
export const IcApple = (p) => (
  <svg {...ico} {...p}>
    <path fill="currentColor" d="M12.15 6.9c-.95 0-2.42-1.08-3.96-1.04-2.04.03-3.91 1.18-4.96 3.01-2.12 3.68-.55 9.1 1.52 12.09 1.01 1.45 2.2 3.09 3.79 3.04 1.52-.07 2.09-.99 3.93-.99 1.83 0 2.35.99 3.96.95 1.64-.03 2.68-1.48 3.68-2.95 1.16-1.69 1.64-3.33 1.66-3.42-.04-.01-3.18-1.22-3.22-4.86-.03-3.04 2.48-4.49 2.6-4.56-1.43-2.09-3.62-2.32-4.39-2.38-2-.16-3.68 1.09-4.61 1.09zM15.53 3.83c.84-1.01 1.4-2.43 1.25-3.83-1.21.05-2.66.8-3.53 1.82-.78.9-1.46 2.34-1.27 3.71 1.34.1 2.71-.69 3.55-1.7z" />
  </svg>
);
export const IcPlay = (p) => (
  <svg {...ico} {...p}>
    <path fill="#00C2FF" d="M3.6 1.9 13.4 12l-9.8 10.1c-.33-.22-.53-.62-.53-1.12V3.02c0-.5.2-.9.53-1.12z" />
    <path fill="#00E07A" d="M3.6 1.9c.34-.23.84-.24 1.36.06L16.9 8.8 13.4 12z" />
    <path fill="#FFC824" d="m16.9 8.8 3.34 1.92c1.02.59 1.02 1.97 0 2.56L16.9 15.2 13.4 12z" />
    <path fill="#FF3A44" d="M13.4 12 16.9 15.2 4.96 22.04c-.52.3-1.02.29-1.36.06z" />
  </svg>
);
export const IcTelegram = (p) => (
  <svg {...ico} {...p}>
    <circle cx="12" cy="12" r="11" fill="#2AABEE" />
    <path fill="#fff" d="M5.6 11.7 16.9 7.3c.53-.2.99.13.82.93l-1.92 9.06c-.14.65-.53.8-1.07.5l-2.96-2.18-1.43 1.38c-.16.16-.29.29-.6.29l.21-3.03 5.52-4.99c.24-.21-.05-.33-.37-.12l-6.82 4.3-2.94-.92c-.64-.2-.65-.64.13-.94z" />
  </svg>
);

/* ───────── illyustratsiyalar (bir xil palitra, bir xil soya) ───────── */
const ill = (vb) => ({ viewBox: vb, 'aria-hidden': true, focusable: 'false', preserveAspectRatio: 'xMidYMid meet' });
const Shadow = ({ cx, cy, rx }) => <ellipse cx={cx} cy={cy} rx={rx} ry={rx * 0.12} fill="#C2540A" opacity=".16" />;

/** 1-qadam: telefonda buyurtma */
export const IllPhone = (p) => (
  <svg {...ill('0 0 200 160')} {...p}>
    <ellipse cx="100" cy="80" rx="74" ry="62" fill="url(#lg-glow)" />
    <Shadow cx={100} cy={150} rx={54} />
    <g transform="rotate(-14 100 80)">
      <rect x="62" y="12" width="76" height="134" rx="15" fill="url(#lg-dark)" />
      <rect x="66.5" y="17" width="67" height="124" rx="11" fill="#FFF8F1" />
      <rect x="88" y="20" width="24" height="5.5" rx="2.75" fill="#1C1410" />
      <rect x="73" y="31" width="30" height="4" rx="2" fill="#FFB25C" />
      <rect x="73" y="38" width="20" height="3" rx="1.5" fill="#E8D8CA" />
      {/* burger */}
      <path fill="url(#lg-bun)" d="M78 70c0-10 9.8-17 22-17s22 7 22 17z" />
      <g fill="#FFF3D9"><ellipse cx="92" cy="60" rx="1.6" ry="1" /><ellipse cx="101" cy="57" rx="1.6" ry="1" /><ellipse cx="109" cy="61" rx="1.6" ry="1" /><ellipse cx="98" cy="64" rx="1.6" ry="1" /></g>
      <path fill="#3DBA4E" d="M76 72c3-2 5 2 8 0s5 2 8 0 5 2 8 0 5 2 8 0 5 2 8 0 5 2 8 0v3H76z" />
      <path fill="#FFC824" d="M78 74h44l-6 6-4-3z" />
      <rect x="77" y="76" width="46" height="8" rx="4" fill="#7A3B17" />
      <path fill="url(#lg-bun)" d="M78 85h44c0 4-3 7-7 7H85c-4 0-7-3-7-7z" />
      <rect x="73" y="100" width="54" height="4" rx="2" fill="#E8D8CA" />
      <rect x="73" y="107" width="34" height="3" rx="1.5" fill="#EFE3D8" />
      <rect x="73" y="118" width="54" height="13" rx="6.5" fill="url(#lg-or)" />
      <rect x="88" y="123" width="24" height="3" rx="1.5" fill="#fff" />
      <path fill="#fff" opacity=".22" d="M66.5 28c0-6 5-11 11-11h20L66.5 96z" />
    </g>
  </svg>
);

/** 2-qadam: qozonda tayyorlanadi (bug' — sekin animatsiya) */
export const IllPot = (p) => (
  <svg {...ill('0 0 200 160')} {...p}>
    <ellipse cx="100" cy="96" rx="80" ry="50" fill="url(#lg-glow)" />
    <Shadow cx={100} cy={148} rx={60} />
    <g className="lnd-steam" fill="none" stroke="#FFB070" strokeWidth="4" strokeLinecap="round" opacity=".75">
      <path d="M80 58c-6-8 6-12 0-20s4-12 0-18" />
      <path d="M100 54c-6-8 6-12 0-20s4-12 0-18" />
      <path d="M120 58c-6-8 6-12 0-20s4-12 0-18" />
    </g>
    <rect x="30" y="92" width="22" height="10" rx="5" fill="#2F2420" />
    <rect x="148" y="92" width="22" height="10" rx="5" fill="#2F2420" />
    <path fill="url(#lg-metal)" d="M46 80h108v36c0 18-15 30-33 30H79c-18 0-33-12-33-30z" />
    <path fill="#fff" opacity=".16" d="M58 86h10v44c-6-4-10-9-10-15z" />
    <ellipse cx="100" cy="80" rx="56" ry="11" fill="#4A3C35" />
    <ellipse cx="100" cy="80" rx="50" ry="8.5" fill="url(#lg-or)" />
    <g>
      <ellipse cx="84" cy="78" rx="5" ry="2.4" fill="#C9481A" />
      <ellipse cx="104" cy="76" rx="5.5" ry="2.6" fill="#8E3E1A" />
      <ellipse cx="120" cy="80" rx="5" ry="2.4" fill="#C9481A" />
      <path d="M92 82l4-2M110 83l4-2M74 81l4-1M128 77l4-1" stroke="#3DBA4E" strokeWidth="2" strokeLinecap="round" />
      <path d="M96 79l5-1M116 76l4 1" stroke="#FFE08A" strokeWidth="2" strokeLinecap="round" />
    </g>
  </svg>
);

/** 3-qadam / CTA: skuterdagi kuryer */
export const IllCourier = (p) => (
  <svg {...ill('0 0 200 160')} {...p}>
    <ellipse cx="104" cy="96" rx="82" ry="52" fill="url(#lg-glow)" />
    <Shadow cx={104} cy={148} rx={66} />
    <g stroke="#FFB070" strokeWidth="3.4" strokeLinecap="round" opacity=".7">
      <path d="M8 92h20M14 104h18M6 116h16" />
    </g>
    {/* g'ildiraklar */}
    <circle cx="58" cy="128" r="17" fill="#2A1E18" />
    <circle cx="58" cy="128" r="7.5" fill="#A89A90" />
    <circle cx="152" cy="128" r="17" fill="#2A1E18" />
    <circle cx="152" cy="128" r="7.5" fill="#A89A90" />
    {/* skuter */}
    <path fill="url(#lg-or-deep)" d="M66 114h72l-6 10H70z" />
    <path fill="url(#lg-or)" d="M34 122c-2-20 18-30 44-26l18 18-10 10H40c-3 0-5.6-.6-6-2z" />
    <path fill="#fff" opacity=".25" d="M42 108c6-8 18-11 30-10l-6 4c-9 0-17 2-24 6z" />
    <path fill="url(#lg-or)" d="M130 118 148 72h9l-15 48z" />
    <path fill="none" stroke="#E04E00" strokeWidth="6" strokeLinecap="round" d="M134 124a18 18 0 0 1 36 0" />
    <path stroke="#2A1E18" strokeWidth="5" strokeLinecap="round" d="M146 72l18-5" />
    <circle cx="156" cy="84" r="4.5" fill="#FFE7A8" />
    {/* quti */}
    <rect x="30" y="54" width="44" height="40" rx="7" fill="url(#lg-or-deep)" />
    <rect x="30" y="54" width="44" height="9" rx="4.5" fill="#FF9A3D" />
    <path fill="#fff" d="M43 74c0-5 4.3-8.5 9-8.5s9 3.5 9 8.5z" />
    <rect x="41" y="75" width="22" height="3.4" rx="1.7" fill="#fff" />
    {/* kuryer */}
    <path fill="none" stroke="#2E3A55" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" d="M84 98l22 6 8 12" />
    <path fill="url(#lg-or)" d="M76 100c-5-20 3-38 20-40 11-1 17 9 14 24l-12 18z" />
    <path fill="#fff" opacity=".22" d="M84 70c3-6 7-9 12-10-4 4-7 9-8 16z" />
    <path fill="none" stroke="url(#lg-or)" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" d="M102 72l20 10 22-8" />
    <circle cx="145" cy="73" r="4.6" fill="#2A1E18" />
    <circle cx="102" cy="44" r="15" fill="url(#lg-or)" />
    <rect x="104" y="37" width="16" height="10" rx="5" fill="#2A1E18" />
    <path fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".55" d="M92 36a12 12 0 0 1 8-6" />
  </svg>
);

/** Hamkorlik: restoran paneli (planshet) */
export const IllTablet = ({ label, ...p }) => (
  <svg {...ill('0 0 320 240')} {...p}>
    <ellipse cx="160" cy="120" rx="150" ry="100" fill="url(#lg-glow)" />
    <Shadow cx={170} cy={226} rx={110} />
    <path fill="#3A2C24" d="M150 224l18-46h20l-8 46z" />
    <rect x="128" y="218" width="78" height="8" rx="4" fill="#2A1E18" />
    <g transform="rotate(-8 160 110)">
      <rect x="22" y="22" width="276" height="180" rx="20" fill="url(#lg-dark)" />
      <rect x="33" y="33" width="254" height="158" rx="11" fill="url(#lg-screen)" />
      <path fill="url(#lg-or)" d="M58 70c0-9 7.4-15 16.4-15S90.8 61 90.8 70z" />
      <rect x="55" y="71" width="38" height="5" rx="2.5" fill="url(#lg-or-deep)" />
      <text x="102" y="68" fill="#fff" fontFamily="Manrope, system-ui, sans-serif" fontSize="21" fontWeight="800" fontStyle="italic">Lokma Go</text>
      <text x="103" y="84" fill="#fff" fillOpacity=".7" fontFamily="Manrope, system-ui, sans-serif" fontSize="11.5" fontWeight="600">{label}</text>
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(0 ${i * 29})`}>
          <rect x="55" y="104" width="212" height="21" rx="7" fill="#fff" fillOpacity=".07" />
          <rect x="66" y="112" width={[104, 86, 120][i]} height="5" rx="2.5" fill="#fff" fillOpacity=".75" />
          <rect x="241" y="107" width="16" height="15" rx="4" fill="#22C55E" />
          <path fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" d="m245 114.6 2.6 2.6 5-5" />
        </g>
      ))}
      <path fill="#fff" opacity=".06" d="M33 44c0-6 5-11 11-11h120L33 150z" />
    </g>
  </svg>
);
