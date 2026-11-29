/*
 * Tuman tanlagiç va avtomatik aniqlaş — standart ŎÇIQ (Vercel: VITE_DISTRICT_SELECTOR_ENABLED / VITE_DISTRICT_AUTO_DETECT_ENABLED).
 * Ikkinçi qulf — server: /districts javobidagi `boundaries` (DISTRICT_BOUNDARIES_ENABLED, ...). Ikkalasi ham yoqilmagunça
 * header'da heç narsa kŏrinmaydi va katalog sŏrovlariga `district` qŏşilmaydi — ilova avvalgidek.
 */
export const DISTRICT_SELECTOR_ENABLED = import.meta.env?.VITE_DISTRICT_SELECTOR_ENABLED === 'true';
export const DISTRICT_AUTO_DETECT_ENABLED = DISTRICT_SELECTOR_ENABLED && import.meta.env?.VITE_DISTRICT_AUTO_DETECT_ENABLED === 'true';
