export const LIMITS = {
  sku: 60,
  barcode: 60,
  categoryId: 60,
  productName: 255,
  counterparty: 180,
  messageText: 2000,
};

export const tooLong = (value, limit) => value.length > limit;
