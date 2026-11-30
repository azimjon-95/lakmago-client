/* Landing ikonkalari — inline SVG (tashqi kutubxona yo'q, bundle kichik). Hammasi aria-hidden: matn yonida turadi. */
const base = { width: '1em', height: '1em', viewBox: '0 0 24 24', 'aria-hidden': true, focusable: 'false' };
const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' };

export const IconApple = (p) => (
  <svg {...base} {...p}>
    <path fill="currentColor" d="M16.4 12.7c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9s-1.8-.8-3-.8c-1.5 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7 2-1.1 2.8-2.2c.9-1.3 1.2-2.5 1.3-2.6-.1 0-2.5-1-2.5-3.9zM14.2 5.8c.6-.8 1.1-1.8.9-2.8-.9 0-2 .6-2.6 1.4-.6.7-1.1 1.7-.9 2.7 1 .1 2-.5 2.6-1.3z" />
  </svg>
);

export const IconPlay = (p) => (
  <svg {...base} {...p}>
    <path fill="#00C3FF" d="M4 2.5 13.3 12 4 21.5z" />
    <path fill="#00E676" d="M4 2.5 17 9.8 13.3 12z" />
    <path fill="#FFC400" d="M17 9.8 21 12l-4 2.2-3.7-2.2z" />
    <path fill="#FF3D57" d="M13.3 12 17 14.2 4 21.5z" />
  </svg>
);

export const IconTelegram = (p) => (
  <svg {...base} {...p}>
    <path fill="#2AABEE" d="M21.5 4.5 2.8 11.7c-.8.3-.8.8-.1 1l4.7 1.5 1.8 5.6c.2.6.1.8.7.8.5 0 .7-.2 1-.5l2.3-2.3 4.7 3.5c.9.5 1.5.2 1.7-.8L22.800 5.800c.3-1.200-.5-1.700-1.300-1.300zM8.300 13.600l9.700-6.100c.5-.3.9-.1.5.2l-8.300 7.500-.3 3.400-1.600-5z" />
  </svg>
);

export const IconGlobe = (p) => (
  <svg {...base} {...p} {...stroke}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3c3 3.500 3 14.500 0 18M12 3c-3 3.500-3 14.500 0 18" />
  </svg>
);

export const IconArrow = (p) => (<svg {...base} {...p} {...stroke}><path d="M5 12h14M13 6l6 6-6 6" /></svg>);
export const IconChevron = (p) => (<svg {...base} {...p} {...stroke}><path d="m6 9 6 6 6-6" /></svg>);
export const IconMenu = (p) => (<svg {...base} {...p} {...stroke}><path d="M4 7h16M4 12h16M4 17h16" /></svg>);
export const IconClose = (p) => (<svg {...base} {...p} {...stroke}><path d="m6 6 12 12M18 6 6 18" /></svg>);

export const IconBolt = (p) => (<svg {...base} {...p}><path fill="currentColor" d="M13.500 2 4.500 13.500H11L10 22l9-11.500h-6.500z" /></svg>);

export const IconShield = (p) => (
  <svg {...base} {...p} {...stroke}>
    <path d="M12 2.500 20 5.500v6c0 5-3.500 8.800-8 10.500-4.500-1.700-8-5.500-8-10.500v-6z" />
    <path d="m8.500 12 2.500 2.500 4.500-5" />
  </svg>
);

export const IconPin = (p) => (
  <svg {...base} {...p} {...stroke}>
    <path d="M12 22s7-6.200 7-12a7 7 0 1 0-14 0c0 5.800 7 12 7 12z" />
    <circle cx="12" cy="10" r="2.500" />
  </svg>
);

export const IconGift = (p) => (
  <svg {...base} {...p} {...stroke}>
    <rect x="3" y="8" width="18" height="4" rx="1" />
    <path d="M5 12v8h14v-8M12 8v12M12 8c-1.500-3-5-3.500-5-1.500S10 8 12 8zm0 0c1.500-3 5-3.500 5-1.500S14 8 12 8z" />
  </svg>
);

export const IconFood = (p) => (
  <svg {...base} {...p} {...stroke}>
    <path d="M6 3v8M4 3v5a2 2 0 0 0 4 0V3M6 11v10M17 21V3c-2.500 1.200-3.500 4-3.500 8H17" />
  </svg>
);

export const IconBasket = (p) => (
  <svg {...base} {...p} {...stroke}>
    <path d="M3 9.500h18l-2 10.500H5zM8 9.500l3-5.500M16 9.500 13 4M9 14v3M12 14v3M15 14v3" />
  </svg>
);

export const IconTable = (p) => (
  <svg {...base} {...p} {...stroke}>
    <rect x="3" y="5" width="18" height="16" rx="3" />
    <path d="M3 10h18M8 3v4M16 3v4M8 14h3" />
  </svg>
);

export const IconTrack = (p) => (
  <svg {...base} {...p} {...stroke}>
    <path d="M12 12.500s4-3.500 4-6.500a4 4 0 1 0-8 0c0 3 4 6.500 4 6.500z" />
    <circle cx="12" cy="6" r="1.300" />
    <path d="M3 21c3.500 0 3.500-4 7-4s3.500 4 7 4 2-3 4-3" strokeDasharray="1 3" />
  </svg>
);

export const IconPhone = (p) => (
  <svg {...base} {...p} {...stroke}>
    <rect x="7" y="2" width="10" height="20" rx="2.500" />
    <path d="M11 18.500h2" />
  </svg>
);

export const IconCard = (p) => (
  <svg {...base} {...p} {...stroke}>
    <rect x="2" y="5" width="20" height="14" rx="3" />
    <path d="M2 10h20M6 15h4" />
  </svg>
);

export const IconScooter = (p) => (
  <svg {...base} {...p} {...stroke}>
    <circle cx="6" cy="17.500" r="2.500" />
    <circle cx="18" cy="17.500" r="2.500" />
    <path d="M8.500 17.500H14l2.500-8H19M13 9.500H9l-1.500 5M16.500 9.500 18 17.500" />
  </svg>
);
