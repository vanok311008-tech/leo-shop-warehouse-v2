import { describe, expect, test } from 'bun:test';
import { parseLegacySettings } from '../src/application/legacySettings.js';
import { fromBackupDto, toBackupDto } from '../src/infrastructure/mappers.js';

const empty = { users: [], categories: [], products: [], images: [], invoices: [], items: [], messages: [] };

describe('legacy settings file', () => {
  test('keeps the threshold and the discounts', () => {
    expect(parseLegacySettings('{"lowStockThreshold":5,"partnerDiscounts":{"light":10}}')).toEqual({
      lowStockThreshold: 5,
      partnerDiscounts: { light: 10 },
    });
  });

  test.each(['not json', '{}', '{"lowStockThreshold":-1,"partnerDiscounts":{"light":500}}'])(
    'falls back to defaults for %s',
    (text) => {
      expect(parseLegacySettings(text)).toEqual({ lowStockThreshold: 10, partnerDiscounts: {} });
    }
  );
});

describe('settings in a backup', () => {
  test('survive a round trip', () => {
    const copy = toBackupDto({
      ...empty,
      categories: [{ id: 'light', name: 'Light', partnerDiscount: 10 }],
      settings: [{ id: 1, lowStockThreshold: 3 }],
    });
    const rows = fromBackupDto(copy);

    expect(rows.categories).toEqual([{ id: 'light', name: 'Light', partnerDiscount: 10 }]);
    expect(rows.settings).toEqual([{ id: 1, lowStockThreshold: 3 }]);
  });

  test('are optional in older copies', () => {
    const rows = fromBackupDto({ ...empty, categories: [{ id: 'light', name: 'Light' }] });

    expect(rows.settings).toBeUndefined();
    expect(rows.categories[0].partnerDiscount).toBeUndefined();
  });
});
