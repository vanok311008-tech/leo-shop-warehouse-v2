import { toNumber } from './numbers.js';

const isPercent = (value) => Number.isInteger(value) && value >= 1 && value <= 99;

export function parsePartnerDiscounts(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { error: 'Некоректний список партнерських знижок' };
  }

  const entries = Object.entries(input).map(([categoryId, percent]) => [categoryId, toNumber(percent)]);
  if (!entries.every(([, percent]) => isPercent(percent))) {
    return { error: 'Знижка має бути цілим числом від 1 до 99' };
  }

  return { data: Object.fromEntries(entries) };
}

export function partnerPrice(price, categoryId, discounts) {
  const percent = Object.hasOwn(discounts, categoryId) ? discounts[categoryId] : 0;
  // Work in kopecks: price * (100 - percent) is then a whole number before rounding
  return Math.round((Math.round(price * 100) * (100 - percent)) / 100) / 100;
}

export const withPartnerPrice = (product, discounts) =>
  Object.hasOwn(discounts, product.categoryId)
    ? { ...product, partnerPrice: partnerPrice(product.price, product.categoryId, discounts) }
    : product;
