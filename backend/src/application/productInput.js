import { LIMITS, tooLong } from './limits.js';
import { MAX_INT, toNumber, isPrice } from './numbers.js';

const BADGES = ['none', 'hit', 'sale', 'new'];

export const isBadge = (value) => BADGES.includes(value);

const LENGTH_CHECKS = [
  ['sku', LIMITS.sku, 'Артикул'],
  ['barcode', LIMITS.barcode, 'Штрих-код'],
  ['name', LIMITS.productName, 'Назва'],
  ['categoryId', LIMITS.categoryId, 'Ідентифікатор категорії'],
];

const isEmpty = (value) => value === undefined || value === null || value === '';

export function parseProductInput(body) {
  const { sku, barcode, name, categoryId, badge = 'none', price, oldPrice, stock } = body || {};

  if (!sku || !barcode || !name || !categoryId || isEmpty(price)) return { error: "Заповніть обов'язкові поля товару" };

  const data = {
    sku: String(sku).trim(),
    barcode: String(barcode).trim(),
    name: String(name).trim(),
    categoryId: String(categoryId).trim(),
    badge,
    price: toNumber(price),
    oldPrice: isEmpty(oldPrice) ? null : toNumber(oldPrice),
    stock: isEmpty(stock) ? 0 : toNumber(stock),
  };

  const lengthError = LENGTH_CHECKS.find(([field, limit]) => tooLong(data[field], limit));
  if (lengthError) return { error: `${lengthError[2]} перевищує ${lengthError[1]} символів` };

  if (!isBadge(data.badge)) return { error: 'Невідома маркетингова мітка' };
  if (!isPrice(data.price)) return { error: "Ціна має бути невід'ємним числом" };
  if (data.oldPrice !== null && !isPrice(data.oldPrice)) return { error: "Стара ціна має бути невід'ємним числом" };
  if (!Number.isInteger(data.stock) || data.stock < 0 || data.stock > MAX_INT) {
    return { error: "Залишок має бути невід'ємним цілим числом" };
  }

  return { data };
}
