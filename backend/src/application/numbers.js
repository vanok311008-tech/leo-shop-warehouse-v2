export const MAX_INT = 2147483647;
const MAX_PRICE = 99999999.99;

export const toNumber = (value) =>
  typeof value === 'number' || (typeof value === 'string' && value.trim()) ? Number(value) : NaN;

export const isPrice = (value) => Number.isFinite(value) && value >= 0 && value <= MAX_PRICE;
