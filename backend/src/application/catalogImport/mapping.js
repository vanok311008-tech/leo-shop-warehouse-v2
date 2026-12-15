import crypto from 'node:crypto';
import { CATEGORY_PREFIX, IN_STOCK_QTY } from './config.js';

const MAX_IMAGE_URL_LENGTH = 500;

export function toCategory(productType) {
  const name = (productType.split('>')[0].trim() || 'Інше').slice(0, 120);
  const id = `${CATEGORY_PREFIX}${crypto.createHash('sha1').update(name).digest('hex').slice(0, 12)}`;
  return { id, name };
}

export function toPrices(row) {
  const regular = Number.parseFloat(row.price);
  const sale = Number.parseFloat(row.sale_price);
  const price = Number.isFinite(sale) ? sale : regular;
  return { price, oldPrice: regular > price ? regular : null };
}

export function toBadge(row) {
  return toPrices(row).oldPrice === null ? 'none' : 'sale';
}

export function toStock(row) {
  return row.availability === 'in stock' ? IN_STOCK_QTY : 0;
}

export function toEntry(row, mainImageUrl) {
  const category = toCategory(row.product_type);
  const extraUrls = row.additional_image_links
    .split(';')
    .map((url) => url.trim())
    .filter(Boolean);

  return {
    category,
    product: {
      sku: row.id,
      barcode: row.id,
      name: row.title.slice(0, 255),
      categoryId: category.id,
      ...toPrices(row),
      stock: toStock(row),
      badge: toBadge(row),
    },
    imageUrls: [mainImageUrl, ...extraUrls].filter((url) => url && url.length <= MAX_IMAGE_URL_LENGTH),
  };
}
