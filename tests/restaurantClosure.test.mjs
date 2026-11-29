import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const rd = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

const hook = rd('src/hooks/useOpenStatus.js');
assert.match(hook, /source\?\.manualClosed === true \|\| source\?\.restaurantClosed === true/);
assert.match(hook, /const isOpen = manualClosed \? false/);
assert.match(hook, /dish\?\.restaurantClosed === true/);
// qo'lda yopilganda jadval ma'lumoti ko'rsatilmaydi
assert.match(hook, /const offToday = manualClosed \? false/);
assert.match(hook, /const nextOpen = manualClosed \? null/);

const card = rd('src/components/RestaurantCard.jsx');
assert.match(card, /r\.manualClosed === true/);
assert.match(card, /\(hours \|\| days \|\| manual\)/);
assert.match(card, /rcard__reason/);
assert.match(rd('src/components/MarketStoreCard/MarketStoreCard.jsx'), /r\.manualClosed === true/);

const alertSrc = rd('src/components/ClosedAlert.jsx');
assert.match(alertSrc, /info\.manualClosed === true/);
assert.match(alertSrc, /!manual && info\.hoursLabel/);

const page = rd('src/pages/Restaurant/RestaurantPage.jsx');
assert.match(page, /if \(manualClosed\) \{ haptic\(\); showClosed/);
const resv = rd('src/pages/Reservation/ReservationPage.jsx');
assert.match(resv, /disabled=\{!valid \|\| manualClosed\}/);
assert.match(resv, /submittingRef\.current \|\| manualClosed/);
console.log('restaurantClosure OK');
