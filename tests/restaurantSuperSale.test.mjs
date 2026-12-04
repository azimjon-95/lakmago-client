import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isDiscountedDish, discountPercent } from '../src/lib/discount.js';

const src = readFileSync(new URL('../src/pages/Restaurant/RestaurantPage.jsx', import.meta.url), 'utf8');

test('chegirma qoidasi: faqat oldPrice > price', () => {
  assert.equal(isDiscountedDish({ price: 8000, oldPrice: 10000 }), true);
  assert.equal(isDiscountedDish({ price: 10000, oldPrice: 10000 }), false);
  assert.equal(isDiscountedDish({ price: 10000 }), false);
  assert.equal(discountPercent({ price: 7500, oldPrice: 10000 }), 25);
});

test('restoran sahifasi: chegirmalilar BARCHA kategoriyadan yig\'iladi, birinchi bo\'lim, yo\'q bo\'lsa chiqmaydi', () => {
  assert.ok(src.includes("restaurantDishes\n      .filter(isDiscountedDish)"), 'barcha taomlardan filtrlanadi (kategoriyadan emas)');
  assert.ok(src.includes('if (sale.length > 0) list.unshift([SALE_TAB, sale]);'), 'bo\'sh bo\'lsa qo\'shilmaydi, bo\'lsa — boshiga');
  assert.ok(src.includes("title={t('discountedDishes')}"), 'sarlavha — Super Chegirmalar');
});

test('sarlavha 3 tilda bor: Super Chegirmalar', async () => {
  const { translations } = await import('../src/i18n/translations.js');
  assert.equal(translations.uz.discountedDishes, 'Super Chegirmalar');
  assert.ok(translations.uzc.discountedDishes && translations.ru.discountedDishes);
});
