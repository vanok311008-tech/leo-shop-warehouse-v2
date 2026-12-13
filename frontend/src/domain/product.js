export const salePrice = (product) => product.partnerPrice ?? product.price;

export function stockLevel(stock, lowStockThreshold) {
  if (stock <= 0) return 'out';
  if (stock <= lowStockThreshold) return 'low';
  return 'in';
}
