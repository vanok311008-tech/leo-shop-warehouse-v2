import { describe, expect, test } from 'bun:test';
import { isGuestOrder, toTrackedOrder } from '../src/application/orderTracking.js';
import { parsePartnerDiscounts, partnerPrice, withPartnerPrice } from '../src/application/partnerPricing.js';

describe('partner pricing', () => {
  test('discounts only the listed categories and rounds to kopecks', () => {
    expect(partnerPrice(99.99, 'light', { light: 15 })).toBe(84.99);
    expect(partnerPrice(99.99, 'toys', { light: 15 })).toBe(99.99);
    expect(withPartnerPrice({ price: 100, categoryId: 'light' }, { light: 10 }).partnerPrice).toBe(90);
    expect(withPartnerPrice({ price: 100, categoryId: 'toys' }, {})).not.toHaveProperty('partnerPrice');
  });

  test('accepts whole percents from 1 to 99', () => {
    expect(parsePartnerDiscounts({ light: '10' }).data).toEqual({ light: 10 });
    expect(parsePartnerDiscounts({}).data).toEqual({});
    for (const input of [{ light: 0 }, { light: 100 }, { light: 1.5 }, { light: '' }, null, []]) {
      expect(parsePartnerDiscounts(input).error).toBeString();
    }
  });
});

describe('order tracking', () => {
  const invoice = {
    id: 'INV-1',
    type: 'outgoing',
    status: 'new',
    user_id: null,
    counterparty: 'Ivan, +380000000000',
    created_at: new Date(0),
    total: 100,
    items: [{ productId: 1, productName: 'Lamp', sku: 'A1', qty: 1, price: 100 }],
  };

  test('covers guest outgoing invoices only', () => {
    expect(isGuestOrder(invoice)).toBeTrue();
    expect(isGuestOrder({ ...invoice, user_id: 3 })).toBeFalse();
    expect(isGuestOrder({ ...invoice, type: 'incoming' })).toBeFalse();
  });

  test('does not expose the counterparty', () => {
    const tracked = toTrackedOrder(invoice);

    expect(JSON.stringify(tracked)).not.toContain('+380');
    expect(tracked.items).toEqual([{ productName: 'Lamp', qty: 1, price: 100 }]);
  });
});
