const { MAX_INT, toNumber, isPrice } = require('./numbers');

const BADGES = ['none', 'hit', 'sale', 'new'];

const isEmpty = (value) => value === undefined || value === null || value === '';

function parseProductInput(body) {
  const { sku, barcode, name, categoryId, badge = 'none', price, oldPrice, stock } = body || {};

  if (!sku || !barcode || !name || !categoryId || isEmpty(price)) return { error: 'Missing required product fields' };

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

  if (!BADGES.includes(data.badge)) return { error: 'Unknown badge' };
  if (!isPrice(data.price)) return { error: 'Price must be a non-negative number' };
  if (data.oldPrice !== null && !isPrice(data.oldPrice)) return { error: 'Old price must be a non-negative number' };
  if (!Number.isInteger(data.stock) || data.stock < 0 || data.stock > MAX_INT) {
    return { error: 'Stock must be a non-negative integer' };
  }

  return { data };
}

module.exports = { parseProductInput };
