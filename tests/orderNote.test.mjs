/*
 * Buyurtmaga IXTIYORIY izoh (restoranga): lib + placeOrder shartnomasi + komponent chizilishi (Vite SSR).
 * npm run test:order-note
 */
import { createServer } from 'vite';
import React from 'react';
import { renderToString } from 'react-dom/server';
globalThis.localStorage = (() => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; })();
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } });
let bad = 0;
const check = (n, c) => { console.log((c ? '  ✓ ' : '  ✗ FAIL: ') + n); if (!c) bad++; };
try {
  const N = await server.ssrLoadModule('/src/lib/orderNote.js');
  console.log('\n[1] lib/orderNote');
  check('matn bo\'lmasa → ""', N.cleanNote(undefined) === '' && N.cleanNote(null) === '' && N.cleanNote(7) === '');
  check('faqat bo\'sh joy → ""', N.cleanNote('  \n ') === '');
  check('bo\'sh joylar tartiblanadi', N.cleanNote('  achchiq   bo\'lmasin ') === "achchiq bo'lmasin");
  check('bidi/zero-width olib tashlanadi', N.cleanNote('a‮b​c') === 'abc');
  check(`uzun matn ${N.NOTE_MAX} belgiga kesiladi`, N.noteLength(N.cleanNote('я'.repeat(500))) === N.NOTE_MAX);
  check('emoji o\'rtasidan kesilmaydi', !N.cleanNote('🍕'.repeat(300)).includes('�') && N.noteLength(N.cleanNote('🍕'.repeat(300))) === N.NOTE_MAX);
  check('limitTyping: yozishda bo\'sh joyni "yemaydi"', N.limitTyping('a  b ') === 'a  b ');
  check('appendChip: bo\'sh matnga — chip o\'zi', N.appendChip('', 'Piyozsiz') === 'Piyozsiz');
  check('appendChip: ketma-ket — ", " bilan', N.appendChip('Piyozsiz', 'Sous alohida') === 'Piyozsiz, sous alohida');
  check('appendChip: takror qo\'shilmaydi', N.appendChip('piyozsiz, sous alohida', 'Piyozsiz') === 'piyozsiz, sous alohida');
  check('appendChip: sig\'masa o\'zgarishsiz', N.appendChip('x'.repeat(195), 'Sous alohida') === 'x'.repeat(195));
  const groups = [{ restaurant: { id: 'r1' } }, { restaurant: { id: 'r2' } }];
  const m = N.notesForGroups({ r1: ' Piyozsiz ', r2: '   ', gone: 'x' }, groups);
  check('notesForGroups: bo\'sh va savatda yo\'q restoran tashlanadi', JSON.stringify(m) === '{"r1":"Piyozsiz"}');
  N.saveNoteDrafts({ r1: 'Piyozsiz', r2: '  ' }, 1000);
  check('qoralama saqlanadi (bo\'shi yo\'q)', JSON.stringify(N.loadNoteDrafts(2000)) === '{"r1":"Piyozsiz"}');
  check('qoralama 24 soatdan keyin eskiradi', JSON.stringify(N.loadNoteDrafts(1000 + 25 * 3600 * 1000)) === '{}');
  N.clearNoteDrafts();
  check('clearNoteDrafts → bo\'sh', JSON.stringify(N.loadNoteDrafts()) === '{}');

  console.log('\n[2] placeOrder: customerNote shartnomasi');
  const { api } = await server.ssrLoadModule('/src/api/index.js');
  const { useOrders } = await server.ssrLoadModule('/src/store/orders.js');
  const { _resetCheckoutKeyForTest, clearCheckoutKey } = await server.ssrLoadModule('/src/lib/checkoutKey.js');
  const HEX = { a: 'a'.repeat(24), b: 'b'.repeat(24) };
  const mkGroup = (id) => ({ restaurant: { id: HEX[id], name: `R${id}`, deliveryMin: 20, deliveryMax: 30, deliveryFee: 10000 }, items: [{ dish: { id: `d${id}`, name: 'Taom' }, quantity: 1, unitPrice: 15000 }], subtotal: 15000 });
  const sent = [];
  api.createOrder = async (p) => { sent.push(JSON.parse(JSON.stringify(p))); return { groupId: 'G1', orders: [{ _id: 'o1', restaurantId: 'a', items: [], total: 1 }, { _id: 'o2', restaurantId: 'b', items: [], total: 1 }] }; };
  const place = (groups, notes, method = 'cash') => useOrders.getState().placeOrder(groups, 1, { id: 'x', address: 'A', lat: 41.3, lng: 69.2 }, 'X', method, '+998900000000', 0, { fulfillment: 'delivery', ...(notes ? { notes } : {}) });
  sent.length = 0; _resetCheckoutKeyForTest(); clearCheckoutKey();
  await place([mkGroup('a'), mkGroup('b')], { [HEX.a]: '  Achchiq bo\'lmasin ' });
  check('izohli restoran: customerNote (tozalangan) ketadi', sent[0].orders[0].customerNote === "Achchiq bo'lmasin");
  check('izohsiz restoran: customerNote MAYDONI YO\'Q (ixtiyoriy)', !('customerNote' in sent[0].orders[1]));
  await place([mkGroup('a')], null);
  check('notes berilmasa: hech bir buyurtmada customerNote yo\'q (eski oqim)', !('customerNote' in sent[1].orders[0]));
  await place([mkGroup('a')], { [HEX.a]: '   ' });
  check('faqat bo\'sh joy → yuborilmaydi', !('customerNote' in sent[2].orders[0]));
  await place([mkGroup('a'), mkGroup('b')], { [HEX.b]: 'Sous alohida' }, 'click');
  check('karta + 2 restoran: izoh to\'g\'ri restoranga, checkoutKey ham bor', sent[3].orders[1].customerNote === 'Sous alohida' && !('customerNote' in sent[3].orders[0]) && typeof sent[3].checkoutKey === 'string');
  check('izoh narx maydonlariga tegmaydi (subtotal/deliveryFee o\'zgarmagan)', sent[0].orders[0].subtotal === 15000 && sent[0].orders[0].deliveryFee === sent[3].orders[0].deliveryFee);

  console.log('\n[2b] checkoutKey imzosi va izoh');
  {
    const { cartSignature } = await server.ssrLoadModule('/src/lib/checkoutKey.js');
    const base = { groups: [mkGroup('a'), mkGroup('b')], fulfillment: 'delivery', addressLat: 1, addressLng: 2, paymentMethod: 'click' };
    const s0 = cartSignature(base);
    check('izohsiz: imzo avvalgidek (notes yo\'q = bo\'sh notes)', s0 === cartSignature({ ...base, notes: {} }) && !s0.includes('"n"'));
    check('izoh qo\'shilsa imzo o\'zgaradi', cartSignature({ ...base, notes: { [HEX.a]: 'Piyozsiz' } }) !== s0);
    check('izoh matni o\'zgarsa imzo o\'zgaradi', cartSignature({ ...base, notes: { [HEX.a]: 'Piyozsiz' } }) !== cartSignature({ ...base, notes: { [HEX.a]: 'Sous alohida' } }));
    sent.length = 0; clearCheckoutKey();
    await place([mkGroup('a'), mkGroup('b')], { [HEX.a]: 'Piyozsiz' }, 'click');
    await place([mkGroup('a'), mkGroup('b')], { [HEX.a]: 'Piyozsiz' }, 'click');
    await place([mkGroup('a'), mkGroup('b')], { [HEX.a]: 'Sous alohida' }, 'click');
    check('bir xil savat+izoh: qayta urinishda kalit SAQLANADI', sent[0].checkoutKey === sent[1].checkoutKey);
    check('izoh o\'zgardi: YANGI kalit (eski izohli guruh qaytarilmaydi)', sent[2].checkoutKey !== sent[1].checkoutKey);
  }

  console.log('\n[2c] Hisobdan chiqish: izoh qoralamasi tozalanadi');
  {
    const { useUser } = await server.ssrLoadModule('/src/store/user.js');
    useUser.setState({ logout: async () => {} });
    const { signOut } = await server.ssrLoadModule('/src/lib/session.js');
    N.saveNoteDrafts({ r1: 'Oldingi mijoz izohi' });
    await signOut();
    check('signOut → loadNoteDrafts bo\'sh', JSON.stringify(N.loadNoteDrafts()) === '{}');
  }

  console.log('\n[3] OrderNote komponenti (SSR)');
  const { OrderNote } = await server.ssrLoadModule('/src/components/Cart/OrderNote.jsx');
  const { translations } = await server.ssrLoadModule('/src/i18n/translations.js');
  const t = (k) => translations.uz[k] ?? `!${k}`;
  const chips = ['orderNoteChip1', 'orderNoteChip2', 'orderNoteChip3', 'orderNoteChip4'].map(t);
  const render = (value) => renderToString(React.createElement(OrderNote, { value, onChange() {}, t, restaurantName: 'Totli', chips }));
  let html = render('');
  check('bo\'sh: yig\'ilgan qator "izoh qo\'shish" + "ixtiyoriy"', html.includes('data-testid="order-note-toggle"') && html.includes('ixtiyoriy') && html.includes('Restoranga izoh qo&#x27;shish'));
  check('bo\'sh: matn maydoni hali ochilmagan (ixcham)', !html.includes('order-note-input'));
  html = render('Achchiq bo\'lmasin');
  check('izoh bor: qisqa ko\'rinish chiqadi', html.includes('order-note-preview') && html.includes('Achchiq bo&#x27;lmasin') && !html.includes('ixtiyoriy'));
  check('barcha tarjima kalitlari mavjud (uz/uzc/ru)', ['uz', 'uzc', 'ru'].every((l) => ['orderNoteAdd', 'orderNoteOptional', 'orderNoteTitle', 'orderNotePlaceholder', 'orderNoteHint', 'orderNoteClear', 'orderNoteDone', 'orderNoteQuick', 'orderNoteChip1', 'orderNoteChip2', 'orderNoteChip3', 'orderNoteChip4'].every((k) => translations[l][k])));
  const cnt = ['uz', 'uzc', 'ru'].map((l) => Object.keys(translations[l]).length);
  check(`i18n bloklari teng: ${cnt.join('/')}`, cnt[0] === cnt[1] && cnt[1] === cnt[2]);
} finally { await server.close(); }
console.log(bad ? `\n✗ ${bad} ta XATO` : '\n✓ hammasi o\'tdi');
process.exit(bad ? 1 : 0);
