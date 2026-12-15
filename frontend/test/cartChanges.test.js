import { describe, expect, test } from 'bun:test';
import { describeCartChange, hasPriceChanged, totalsDiffer } from '../src/domain/cart.js';

const item = (patch = {}) => ({ productId: 1, qty: 2, price: 100, ...patch });

describe('cart changes', () => {
  test('notices a new price only for items that stay in the cart', () => {
    expect(hasPriceChanged([item()], [item({ price: 90 })])).toBeTrue();
    expect(hasPriceChanged([item()], [item()])).toBeFalse();
    expect(hasPriceChanged([item()], [])).toBeFalse();
  });

  test('describes what changed', () => {
    expect(describeCartChange([item()], [item()])).toBe('');
    expect(describeCartChange([item()], [item({ price: 90 })])).toBe('Ціни в кошику оновлено');
    expect(describeCartChange([item()], [item({ qty: 1 })])).toBe('Кошик оновлено відповідно до залишків на складі');
    expect(describeCartChange([item()], [])).toBe('Кошик оновлено відповідно до залишків на складі');
    expect(describeCartChange([item()], [item({ qty: 1, price: 90 })])).toBe(
      'Кошик оновлено: змінилися ціни та залишки на складі',
    );
  });

  test('matches reduced quantities by product, not by position', () => {
    const before = [item({ productId: 1 }), item({ productId: 2, qty: 5 })];
    const after = [item({ productId: 2, qty: 5 })];

    expect(describeCartChange(before, after)).toBe('Кошик оновлено відповідно до залишків на складі');
  });

  test('compares totals in kopecks', () => {
    expect(totalsDiffer(0.1 + 0.2, 0.3)).toBeFalse();
    expect(totalsDiffer(100, 90)).toBeTrue();
  });
});
