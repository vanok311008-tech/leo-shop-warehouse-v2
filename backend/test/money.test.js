import { describe, expect, test } from 'bun:test';
import { fromKopecks, toKopecks } from '../src/application/money.js';

describe('money', () => {
  test('converts to whole kopecks without floating point drift', () => {
    expect(toKopecks(0.1 + 0.2)).toBe(30);
    expect(toKopecks(19.99)).toBe(1999);
    expect(toKopecks(84.99)).toBe(8499);
  });

  test('formats kopecks as a decimal string', () => {
    expect(fromKopecks(0)).toBe('0.00');
    expect(fromKopecks(5)).toBe('0.05');
    expect(fromKopecks(1999)).toBe('19.99');
    expect(fromKopecks(100000)).toBe('1000.00');
  });
});
