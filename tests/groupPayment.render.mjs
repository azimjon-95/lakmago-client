/*
 * Umumiy to'lov qatori (GroupPaymentLine) + savat bo'linmasi: Vite SSR orqali chizib ko'rish.
 * npm run test:group-payment
 */
import { createServer } from 'vite';
import React from 'react';
import { renderToString } from 'react-dom/server';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } });
let bad = 0;
const check = (n, c) => { console.log((c ? '  ✓ ' : '  ✗ FAIL: ') + n); if (!c) bad++; };
try {
  const { default: GroupPaymentLine } = await server.ssrLoadModule('/src/components/Orders/GroupPaymentLine.jsx');
  const { I18nProvider } = await server.ssrLoadModule('/src/i18n/index.jsx');
  const h = (props) => React.createElement(I18nProvider, null, React.createElement(GroupPaymentLine, props));
  const grp = (over = {}) => ({
    id: 'g1', total: 148000, paymentStatus: 'paid', refundStatus: 'none',
    orders: [
      { id: 'o1', restaurantName: 'Birinchi', status: 'delivering', total: 30000 },
      { id: 'o2', restaurantName: 'Ikkinchi', status: 'cancelled', total: 50000 },
      { id: 'o3', restaurantName: 'Uchinchi', status: 'preparing', total: 68000 },
    ], ...over,
  });
  const label = (s) => `[${s}]`;
  let html = renderToString(h({ group: grp(), currentOrderId: 'o1', statusLabel: label }));
  check('3 restoran, har birining nomi va O\'Z holati alohida', ['Birinchi', 'Ikkinchi', 'Uchinchi', '[delivering]', '[cancelled]', '[preparing]'].every((x) => html.includes(x)));
  check('umumiy jami 148 000 ko\'rinadi', /148[\s ,]?000/.test(html));
  check('joriy buyurtma belgilangan', html.includes('is-current'));
  check('"to\'langan" holati serverdan', html.includes("To&#x27;langan") || html.includes("To'langan"));
  check('qaytarish yo\'q → "qaytarish" yozuvi chiqmaydi', !/Qaytarish kutilmoqda|Qaytarilgan/.test(html));
  html = renderToString(h({ group: grp({ refundStatus: 'refund_pending' }), currentOrderId: 'o2', statusLabel: label }));
  check('refund_pending: "Qaytarish kutilmoqda" (pul qaytdi DEMAYDI)', html.includes('Qaytarish kutilmoqda') && !html.includes('Qaytarilgan'));
  html = renderToString(h({ group: grp({ paymentStatus: 'pending' }), currentOrderId: 'o1', statusLabel: label }));
  check('pending: "To\'lov kutilmoqda", "To\'langan" EMAS', (html.includes('kutilmoqda')) && !html.includes("To&#x27;langan"));
  check('guruh yo\'q → hech narsa chizilmaydi', renderToString(h({ group: null })) === renderToString(React.createElement(I18nProvider, null, null)) || !renderToString(h({ group: null })).includes('group-payment'));
  check('1 buyurtmali guruh → chizilmaydi', !renderToString(h({ group: grp({ orders: [grp().orders[0]] }) })).includes('group-payment'));
} finally { await server.close(); }
console.log(bad ? `✗ ${bad} ta XATO` : '✓ hammasi o\'tdi');
process.exit(bad ? 1 : 0);
