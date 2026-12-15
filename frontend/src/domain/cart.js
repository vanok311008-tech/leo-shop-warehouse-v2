import { salePrice } from './product.js';

export const MIN_CONTACT_LENGTH = 3;

export function reconcileCart(items, products) {
  return items.flatMap((item) => {
    const product = products.find((p) => p.id === item.productId);
    if (!product || product.stock <= 0) return [];
    return [
      {
        ...item,
        name: product.name,
        sku: product.sku,
        price: salePrice(product),
        max: product.stock,
        qty: Math.min(item.qty, product.stock),
      },
    ];
  });
}

export const hasPriceChanged = (before, after) =>
  after.some((item) => {
    const previous = before.find((i) => i.productId === item.productId);
    return previous !== undefined && previous.price !== item.price;
  });

export const hasQuantityReduced = (before, after) =>
  after.length < before.length ||
  after.some((item) => item.qty < before.find((i) => i.productId === item.productId).qty);

export function describeCartChange(before, after) {
  const reduced = hasQuantityReduced(before, after);
  const repriced = hasPriceChanged(before, after);
  if (reduced && repriced) return 'Кошик оновлено: змінилися ціни та залишки на складі';
  if (reduced) return 'Кошик оновлено відповідно до залишків на складі';
  if (repriced) return 'Ціни в кошику оновлено';
  return '';
}

export const totalsDiffer = (expected, actual) => Math.round(expected * 100) !== Math.round(actual * 100);
