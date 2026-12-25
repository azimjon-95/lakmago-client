/*
 * ═══ DO'KON KATEGORIYALARI — KOMPOZITSIYA SXEMASI (namuna rasmdan o'lchangan) ═══
 * Hamma o'lcham "namuna birligi"da: ekran kengligi = 853 birlik (CSS: --u = kenglik / 853). Joylashuv TASODIFIY EMAS: har slotning
 * aniq to'rtburchagi bor, undan CSS Grid chiziqlari (grid-column / grid-row) hisoblanadi (lib/storeMosaic.js).
 *
 * SLOT: x,y,w,h — joyi · v — matn/rasm varianti · shape — SVG kontur (bo'lmasa rx radiusli to'rtburchak) · home — shu joyning "egasi" (CONCEPTS)
 *       text {x,y,w,fs} — matn bloki · art [x,y,w,h] — begona kategoriya rasmi uchun quti · arrow [cx,cy,d]
 * Kompozitsiyani o'zgartirish: faqat shu fayl.
 */
export const REF_W = 853;

export const SLOTS = [
  // 1-qator: katta + 2 kichik
  { id: 'hero', row: 0, home: 'all', v: 'top', x: 19, y: 19, w: 383, h: 282, rx: 48, text: { x: 36, y: 34, w: 210, fs: 42 }, art: [185, 95, 165, 165], arrow: [340.5, 239, 50] },
  { id: 's1', row: 0, home: 'meva', v: 'bottom', x: 417, y: 11, w: 195, h: 271, rx: 48, text: { x: 26, y: 23, w: 160, fs: 27 }, art: [37, 14, 120, 120] },
  { id: 's2', row: 0, home: 'sabzavot', v: 'bottom', x: 627, y: 20, w: 208, h: 264, rx: 48, text: { x: 23, y: 25, w: 174, fs: 27 }, art: [44, 10, 118, 118], arrow: [178.5, 206, 42] },
  // 2-qator: 2 keng
  { id: 'w1', row: 1, home: 'gosht', v: 'top', shape: 'gosht', x: 18, y: 320, w: 419, h: 200, text: { x: 33, y: 24, w: 166, fs: 29 }, art: [222, 24, 150, 150], arrow: [372.5, 154, 46] },
  { id: 'w2', row: 1, home: 'kolbasa', v: 'top', shape: 'kolbasa', x: 454, y: 309, w: 381, h: 232, text: { x: 31, y: 31, w: 166, fs: 29 }, art: [204, 34, 152, 152] },
  // 3-qator: kichik + katta to'lqin
  { id: 'c1', row: 2, home: 'kokat', v: 'center', shape: 'kokat', x: 21, y: 534, w: 275, h: 261, text: { x: 26, y: 28, w: 223, fs: 33 }, art: [78, 14, 118, 112] },
  { id: 'b1', row: 2, home: 'dengiz', v: 'top', shape: 'dengiz', x: 313, y: 527, w: 520, h: 256, text: { x: 59, y: 63, w: 205, fs: 34 }, art: [300, 52, 160, 160], arrow: [210.5, 205, 48] },
  // 4-qator: 2 keng to'lqin (o'ngdagisida rasm chapda)
  { id: 'w3', row: 3, home: 'sut', v: 'top', shape: 'sut', x: 21, y: 783, w: 416, h: 207, text: { x: 37, y: 52, w: 168, fs: 31 }, art: [226, 36, 142, 142], arrow: [170, 165, 46] },
  { id: 'w4', row: 3, home: 'pishloq', v: 'top', shape: 'pishloq', x: 444, y: 785, w: 401, h: 203, text: { x: 221, y: 44, w: 160, fs: 33 }, art: [44, 28, 146, 146], arrow: [352, 152, 46] },
  // 5-qator: 3 kichik
  { id: 's3', row: 4, home: 'saryog', v: 'bottom', x: 27, y: 1008, w: 254, h: 241, rx: 54, text: { x: 30, y: 15, w: 196, fs: 26 }, art: [72, 8, 104, 104], arrow: [218, 196, 44] },
  { id: 's4', row: 4, home: 'non', v: 'bottom', x: 297, y: 1008, w: 260, h: 241, rx: 54, text: { x: 31, y: 15, w: 200, fs: 26 }, art: [78, 8, 104, 104], arrow: [227, 196, 44] },
  { id: 's5', row: 4, home: 'qandolat', v: 'bottom', x: 572, y: 1008, w: 261, h: 241, rx: 54, text: { x: 31, y: 15, w: 200, fs: 26 }, art: [78, 8, 104, 104], arrow: [227, 196, 44] },
];
/** Qator boshlanish chizig'i (y) — to'lmagan oxirgi qator shu yerdan boshlanadi */
export const ROW_TOP = [11, 309, 527, 785, 1008];
/** Oxirgi qatorda 1 yoki 2 kartochka qolsa: teshik qolmaydi, butun kenglik to'ladi (y — qator boshiga nisbatan) */
const slot = (id) => SLOTS.find((s) => s.id === id);
export const TAILS = {
  1: [{ id: 'full', home: null, v: 'top', x: 19, y: 4, w: 816, h: 190, rx: 54, text: { x: 38, y: 38, w: 440, fs: 34 }, art: [560, 22, 146, 146], arrow: [762, 142, 48] }],
  2: [{ ...slot('w1'), y: 11, home: null }, { ...slot('w2'), y: 0, home: null }],
};

/*
 * Namunadagi kategoriyalar. keys — mos kalitlar (eski server: marketCategory, yangi server: katalog kaliti); birinchi topilgani shu joyga tushadi.
 * art — namunadagi o'rni (o'z slotida aynan shu yerda chiziladi). bg — gradient [burchak, ranglar]; dark — oq matn.
 */
export const CONCEPTS = [
  { id: 'all', keys: ['__all__'], art: [0, 0, 383, 282], bg: [120, '#E4F2E1', '#D3E9CD', '#BEDDB4'] },
  { id: 'meva', keys: ['meva', 'yangi_meva'], art: [28, 3, 155, 151], bg: [160, '#FBE9E9', '#F5D3D1'] },
  { id: 'sabzavot', keys: ['sabzavot', 'yangi_sabzavot'], art: [18, -12, 191, 164], bg: [160, '#FEF0E1', '#F9D9C3'] },
  { id: 'gosht', keys: ['gosht', 'gosht_mahsulotlari'], art: [127, 10, 270, 188], bg: [115, '#741C21', '#92333A', '#7F2429'], dark: true },
  { id: 'kolbasa', keys: ['kolbasa', 'kolbasa_sosiska'], art: [136, 23, 245, 180], bg: [150, '#FDF1DC', '#F4D5AB'] },
  { id: 'kokat', keys: ['kokat', 'kokatlar'], art: [71, 6, 124, 128], bg: [160, '#EDF6EA', '#D6EBCF'] },
  { id: 'dengiz', keys: ['dengiz', 'baliq_dengiz_mahsulotlari'], art: [247, 33, 265, 202], bg: [70, '#0E4A70', '#22789F', '#62BEDE'], dark: true },
  { id: 'sut', keys: ['sut', 'sut_mahsulotlari'], art: [184, 9, 232, 205], bg: [110, '#DDEFFC', '#B4D9F5', '#8FC2EC'] },
  { id: 'pishloq', keys: ['pishloq', 'pishloq_mahsulotlari'], art: [22, 27, 206, 164], bg: [150, '#FCEFD8', '#F6D29D'] },
  { id: 'saryog', keys: ['saryog', 'sariyog_margarin'], art: [35, 6, 204, 100], bg: [160, '#FAF5EF', '#F4E6DB'] },
  { id: 'non', keys: ['non', 'non_mahsulotlari'], art: [59, -8, 150, 130], bg: [160, '#FAF5EF', '#F4E6DC'] },
  { id: 'qandolat', keys: ['pechenye', 'qandolat_mahsulotlari', 'shirinliklar'], art: [22, -6, 230, 112], bg: [160, '#FAF4EE', '#F4E5DB'] },
];
/** Qolgan kategoriyalar uchun yumshoq fonlar (ketma-ket almashadi) */
export const SOFT_BG = [
  [160, '#EDF6EA', '#D6EBCF'], [160, '#FBE9E9', '#F5D3D1'], [150, '#FDF1DC', '#F4D5AB'], [150, '#E4F1FC', '#B9DAF5'], [160, '#FEF0E1', '#F9D9C3'], [160, '#F1ECFA', '#DCD0F1'], [160, '#FAF5EF', '#F1E0D2'],
];

/** Ro'yxatda (admin) yo'q katalog kaliti → marketCategory: nom uch tilda va emoji shu yerdan olinadi */
export const CATALOG_LABEL_FROM = {
  yangi_meva: 'meva', yangi_sabzavot: 'sabzavot', kokatlar: 'kokat', quruq_mevalar: 'quruq_meva', tuzlama_marinad: 'tuzlama', gosht_mahsulotlari: 'gosht', parranda_goshti: 'parranda',
  yarim_tayyor_mahsulotlar: 'qiyma', kolbasa_sosiska: 'kolbasa', baliq_dengiz_mahsulotlari: 'dengiz', pishloq_mahsulotlari: 'pishloq', sariyog_margarin: 'saryog', tuxum: 'tuxum',
  non_mahsulotlari: 'non', keks_pishiriqlar: 'pishiriq', qandolat_mahsulotlari: 'tort', pechenye: 'pechenye', guruch_don: 'guruch', un_mahsulotlari: 'un', osimlik_yoglari: 'yog',
  shakar_shirinlashtiruvchi: 'shakar', ziravorlar: 'ziravor', murabbo_jem: 'murabbo', fastfood_mahsulotlari: 'tez_tayyor', nonushta_mahsulotlari: 'nonushta', muzlatilgan_mahsulotlar: 'muzlatilgan',
  mineral_suv: 'suv', sharbatlar: 'sharbat', energetik_ichimliklar: 'energetik', parhezbop_mahsulotlar: 'sogom', qogoz_salfetka: 'qogoz', bir_martalik_idishlar: 'bir_martalik', uy_hayvonlari_ozuqasi: 'uy_hayvon',
};

/** To'lqinsimon konturlar (namunadan olingan; viewBox = slot w×h) */
export const SHAPES = {
  gosht: 'M37.9 1C26.8 3.7 15.3 9.9 9 18.5C2.7 27 1.6 40.4 0.3 52.3C-0.9 64.2 1.5 77.4 1.5 89.7C1.6 102.1 0.2 114.4 0.5 126.6C0.9 138.8 0.2 152.6 3.8 163C7.5 173.3 13.8 183.4 22.3 188.9C30.9 194.4 43.4 194.8 55.3 195.9C67.2 197 81 195.7 93.5 195.7C106.1 195.7 118 195.6 130.6 195.7C143.1 195.7 156.7 195.8 169.1 196C181.5 196.2 193 196.5 204.8 197.1C216.6 197.6 229.4 198.7 240.1 199.1C250.7 199.6 260.2 199.7 268.5 199.8C276.9 199.9 281.1 200.1 290 199.9C299 199.7 310.9 199.3 322.2 198.5C333.5 197.7 346.2 197.2 357.7 195.2C369.3 193.2 382.2 192.1 391.6 186.4C400.9 180.7 409.4 171.1 413.9 160.9C418.3 150.7 417.5 137.4 418.2 125.3C419 113.2 418.2 100.8 418.1 88.5C418.1 76.1 420.2 62.6 418 51.1C415.9 39.7 413 27.1 405.4 19.7C397.8 12.2 384.3 8.8 372.7 6.6C361 4.5 347.6 7.2 335.2 6.9C322.8 6.7 310.6 5.6 298.2 5.2C285.7 4.8 273 4.6 260.6 4.6C248.1 4.6 235.8 4.9 223.3 5.3C210.9 5.6 198.3 6.2 185.9 6.4C173.5 6.7 161.2 7 148.7 6.8C136.2 6.7 123.1 6.3 110.8 5.6C98.6 4.8 87.5 3.1 75.3 2.3C63.1 1.6 48.9 -1.7 37.9 1Z',
  kolbasa: 'M265.2 0.5C253.5 0.9 242.2 2.2 230.6 3.1C219.1 3.9 207.5 4.9 195.9 5.7C184.3 6.4 172.4 6.9 161 7.6C149.6 8.4 138.6 9.8 127.2 10.3C115.8 10.9 104 11.2 92.4 10.9C80.9 10.6 69.1 7.5 57.9 8.5C46.6 9.6 33.6 11.4 24.9 17.3C16.2 23.1 9.4 33.4 5.6 43.7C1.7 53.9 2.4 66.8 1.8 78.6C1.3 90.3 2.6 102.4 2.3 114.1C2 125.7 -0.4 137.5 0.1 148.5C0.5 159.6 0.2 171.7 5.2 180.4C10.1 189 20.4 195.6 29.9 200.2C39.4 204.8 51.4 205.4 62.1 208.2C72.8 211.1 83.8 214.1 94.3 217.4C104.8 220.6 114.7 225.3 125 227.7C135.2 230.1 144.9 231.4 156 231.8C167 232.3 179.8 231.6 191.2 230.6C202.7 229.5 214.1 227.6 224.8 225.4C235.6 223.2 245 219.8 255.6 217.5C266.2 215.1 277.3 211.9 288.5 211.1C299.7 210.4 312 212.7 322.8 213C333.7 213.3 345 216.3 353.6 212.9C362.2 209.5 370 201.5 374.6 192.5C379.1 183.4 379.9 170.1 380.8 158.5C381.6 146.9 380 134.8 379.8 122.9C379.6 111 379.8 98.9 379.6 87C379.3 75.1 380.9 62.5 378.2 51.6C375.5 40.7 371 29.5 363.6 21.8C356.3 14.2 344.5 9.3 334.1 5.8C323.6 2.2 312.3 1.4 300.9 0.5C289.4 -0.4 276.9 0.1 265.2 0.5Z',
  kokat: 'M137.3 0C156.5 0 177 -0 194.4 3C211.8 6 229.3 9.2 241.5 18C253.7 26.8 262 39.7 267.5 56C273.1 72.3 273.9 95.1 274.6 116C275.2 136.8 275.7 161.8 271.6 181C267.4 200.1 260.7 218.8 249.5 231C238.3 243.1 223.1 249 204.4 254C185.7 259 159.8 261.5 137.3 261C114.8 260.5 88 256.5 69.2 251C50.3 245.5 34.9 240.5 24.1 228C13.2 215.5 8.1 194.6 4 176C0 157.3 -0.1 136 0 116C0.2 96 0.5 72.3 5 56C9.6 39.7 14.7 26.8 27.1 18C39.4 9.2 60.8 6 79.2 3C97.6 -0 118.1 0 137.3 0Z',
  dengiz: 'M139.6 0.6C125 1.7 110.2 4.1 96.6 8.4C82.9 12.8 69.5 18.7 57.6 26.6C45.6 34.4 33.5 44.3 24.6 55.6C15.7 66.9 8.2 80.5 4.1 94.1C0.1 107.8 -0.7 123.2 0.5 137.4C1.8 151.5 5.4 166.2 11.8 178.9C18.3 191.6 28.9 203.7 39.5 213.6C50 223.4 62.2 231.6 75 238C87.7 244.4 101.8 249.1 116 252.1C130.1 255.1 145 256.1 159.8 256C174.5 255.9 190.3 254.2 204.6 251.4C218.9 248.6 231.4 242.5 245.5 239.4C259.6 236.2 275.2 233.4 289.1 232.6C303 231.7 318.2 233.6 329 234.3C339.8 235 342.7 236 354.1 236.8C365.5 237.5 383.5 238.5 397.5 238.9C411.5 239.2 426.6 239.9 438.2 239C449.9 238.1 457.7 238.4 467.5 233.6C477.4 228.7 490.3 219.8 497.2 209.9C504.2 199.9 505.8 186.6 509.2 173.7C512.7 160.8 516.2 147 517.8 132.5C519.5 117.9 521.1 101.1 519.1 86.5C517.2 72 513.7 56.8 506.3 45.2C499 33.6 487.5 22.2 474.9 17C462.3 11.7 444.8 11.9 430.7 13.6C416.7 15.3 404.2 22.5 390.7 27.2C377.2 31.8 363.8 38.5 349.7 41.3C335.6 44.1 320.6 45.6 306.3 44.1C292 42.6 277.5 37 264.1 32.1C250.7 27.2 239.2 19.7 225.9 14.7C212.6 9.7 198.6 4.4 184.2 2C169.8 -0.3 154.2 -0.4 139.6 0.6Z',
  sut: 'M38.7 38.6C52.7 35.4 77 34.2 98.7 31.6C120.4 28.9 146.3 26.2 168.8 22.5C191.3 18.9 213.8 13 233.8 9.5C253.9 6 271.4 2.8 288.9 1.5C306.4 0.1 323.6 -1.1 338.9 1.5C354.3 4 369.6 9.7 381 16.5C392.3 23.4 401.2 32.2 407 42.6C412.8 53 415.7 65.5 416 78.8C416.3 92 413.5 107.2 409 121.9C404.5 136.6 399 154.5 389 167.1C379 179.6 365.6 190.7 348.9 197.2C332.3 203.7 310.6 204.7 288.9 206.3C267.2 207.8 242.2 206.6 218.8 206.3C195.5 205.9 172.1 204.9 148.8 204.2C125.4 203.6 97.1 204.4 78.7 202.2C60.4 200.1 49.9 197.9 38.7 191.2C27.5 184.5 18 173.6 11.7 162.1C5.3 150.5 2.2 136.1 0.6 121.9C-0.9 107.7 0.3 88.6 2.7 76.7C5 64.9 8.7 57 14.7 50.6C20.7 44.3 24.7 41.8 38.7 38.6Z',
  pishloq: 'M148.6 0.5C137.4 1.1 126.4 2.5 115.7 4.3C105 6.2 94.4 8.3 84.3 11.6C74.2 15 64 18.5 55.1 24.3C46.2 30 37.4 37.8 30.8 46.2C24.2 54.5 19.7 64.5 15.6 74.2C11.5 83.9 8.8 94.1 6.2 104.4C3.6 114.7 -0 125.7 0 136.2C0 146.8 1.7 158.7 6.5 167.6C11.3 176.5 20 184.2 28.7 189.6C37.4 195.1 48.2 197.9 58.8 200.1C69.4 202.4 80.9 202.9 92.1 203C103.3 203.1 114.9 201.6 126 200.9C137 200.2 147.8 199.4 158.4 198.7C169.1 198.1 179.3 197.5 190 196.9C200.8 196.2 211.7 195.2 222.9 194.8C234.1 194.4 246 194.4 257.1 194.6C268.2 194.8 278.5 195.6 289.5 196.1C300.5 196.5 312 197.7 323.2 197.2C334.3 196.7 346.5 196.3 356.4 193.1C366.2 189.9 375.3 185.1 382.2 178.1C389 171.1 394.4 161.2 397.5 151.3C400.6 141.3 400.1 129.5 400.6 118.2C401.1 107 401.2 95 400.5 83.9C399.8 72.8 400 61.4 396.3 51.6C392.6 41.8 386.2 31.6 378.4 25C370.6 18.3 359.9 13.9 349.4 11.6C338.9 9.4 326.8 11.5 315.5 11.4C304.2 11.4 292.7 12.2 281.5 11.5C270.4 10.9 259.4 9 248.5 7.6C237.6 6.2 227 4.3 216 3.1C205.1 1.9 193.9 0.8 182.7 0.4C171.4 -0.1 159.7 -0.2 148.6 0.5Z',
};
