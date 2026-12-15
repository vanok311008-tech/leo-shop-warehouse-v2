export const salePrice = (product) => product.partnerPrice ?? product.price;

export function stockLevel(stock, lowStockThreshold) {
  if (stock <= 0) return 'out';
  if (stock <= lowStockThreshold) return 'low';
  return 'in';
}

export function matchesProduct(product, term) {
  const needle = term.trim().toLowerCase();
  return [product.name, product.sku, product.barcode].some((value) => value.toLowerCase().includes(needle));
}
