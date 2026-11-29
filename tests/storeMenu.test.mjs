/* Katta dŏkon menyusi (2000+ mahsulot): sahifa dŏkonda butun rŏyxatni sŏramasligi, bŏlimlar sahifa-sahifa yuklanişi (statik). npm run test:store-menu */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const noComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

test('sahifa: restoran dishes faqat dŏkon BŎLMAGANDA sŏraladi; dŏkonda indeks + bŏlim komponenti', () => {
  const page = noComments(src('src/pages/Restaurant/RestaurantPage.jsx'));
  assert.match(page, /useDishes\(restaurant && !isStore \? id : ''\)/);
  assert.match(page, /useStoreMenuIndex\(id, isStore\)/);
  assert.match(page, /<StoreMenuSection/);
  // ulaşilgan mahsulot — butun rŏyxatsiz, bittalab
  assert.match(page, /api\.getDish\(targetId\)/);
});

test('prefetch: dŏkonda miñlab mahsulot oldindan yuklanmaydi (faqat bŏlimlar rŏyxati)', () => {
  const q = noComments(src('src/hooks/queries.js'));
  const fn = q.slice(q.indexOf('export function usePrefetchRestaurant'));
  assert.match(fn, /isStoreRestaurant\(r\)/);
  assert.match(fn, /isStoreRestaurant\(hint\)/, 'kartadagi ma\'lumot bilan menyu restoran bilan PARALLEL');
  // Dŏkon tarmoği — faqat indeks (+preview) sŏrovi, tŏliq rŏyxat emas
  assert.ok(fn.indexOf('storeMenuIndexQuery') < fn.indexOf('api.getDishes'), 'dŏkon tarmoği getDishes dan oldin');
  const idx = q.slice(q.indexOf('export function storeMenuIndexQuery'), q.indexOf('export const useStoreMenuIndex'));
  assert.match(idx, /api\.getMenuIndex\(restaurantId, \{ preview: STORE_MENU_PREVIEW/);
});

test('bŏlim komponenti: kursor-sahifa, skeleton, xatoda qayta uriniş, takrorsiz (id)', () => {
  const c = noComments(src('src/components/RestaurantPage/StoreMenuSection.jsx'));
  assert.match(c, /useStoreMenuSection\(restaurantId, sectionKey, near\)/);   // ekraña yaqinlaşgunça sŏrov yŏq
  assert.match(c, /IntersectionObserver/);
  assert.match(c, /rest-row__sk/);
  assert.match(c, /Qayta uriniş/);
  assert.match(c, /seen\.has\(id\)/);
  const hook = noComments(src('src/hooks/queries.js'));
  assert.match(hook, /getNextPageParam: \(last\) => \(last\?\.hasMore && last\?\.nextCursor \? last\.nextCursor : undefined\)/);
  assert.match(src('src/api/index.js'), /menu\/items\?/);
});
