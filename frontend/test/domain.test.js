import { describe, expect, test } from 'bun:test';
import { reconcileCart } from '../src/domain/cart.js';
import { formatUptime } from '../src/domain/format.js';
import { matchesProduct } from '../src/domain/product.js';
import { canOpenTab } from '../src/domain/tabs.js';

const lamp = { id: 1, name: 'Лампа Leo', sku: 'L-1', barcode: '4820001', price: 100, stock: 3 };

describe('domain', () => {
  test('brings a restored cart up to date', () => {
    const items = [
      { productId: 1, qty: 5, price: 80, max: 9 },
      { productId: 2, qty: 1, price: 10, max: 1 },
    ];

    expect(reconcileCart(items, [lamp])).toEqual([
      { productId: 1, name: 'Лампа Leo', sku: 'L-1', qty: 3, price: 100, max: 3 },
    ]);
  });

  test('finds a product by name, sku or barcode', () => {
    expect(matchesProduct(lamp, ' лампа ')).toBe(true);
    expect(matchesProduct(lamp, 'l-1')).toBe(true);
    expect(matchesProduct(lamp, '4820')).toBe(true);
    expect(matchesProduct(lamp, 'термос')).toBe(false);
  });

  test('formats uptime', () => {
    expect(formatUptime(59)).toBe('0 хв');
    expect(formatUptime(3700)).toBe('1 год 1 хв');
    expect(formatUptime(2 * 86400 + 4 * 3600)).toBe('2 дн 4 год');
  });

  test('opens only the tabs of the role', () => {
    expect(canOpenTab('tracking', null)).toBe(true);
    expect(canOpenTab('invoices', null)).toBe(false);
    expect(canOpenTab('admin', { role: 'storekeeper' })).toBe(false);
    expect(canOpenTab('toString', null)).toBe(false);
  });
});
