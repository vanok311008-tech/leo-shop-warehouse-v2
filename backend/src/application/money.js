export const MAX_TOTAL_KOPECKS = 999999999999;

export const toKopecks = (value) => Math.round(value * 100);

export function fromKopecks(kopecks) {
  const sign = kopecks < 0 ? '-' : '';
  const abs = Math.abs(kopecks);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}
