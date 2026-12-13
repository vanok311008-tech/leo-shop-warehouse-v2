import { toNumber } from './numbers.js';
import { parsePartnerDiscounts } from './partnerPricing.js';

const DEFAULTS = { lowStockThreshold: 10, partnerDiscounts: {} };

export function parseLegacySettings(text) {
  try {
    const parsed = JSON.parse(text);
    const threshold = toNumber(parsed.lowStockThreshold);
    return {
      lowStockThreshold: Number.isInteger(threshold) && threshold >= 0 ? threshold : DEFAULTS.lowStockThreshold,
      partnerDiscounts: parsePartnerDiscounts(parsed.partnerDiscounts).data || DEFAULTS.partnerDiscounts,
    };
  } catch {
    return DEFAULTS;
  }
}
