import { describe, expect, test } from 'bun:test';
import { isRestorableBackup, normalizeBackup } from '../src/application/backup.js';
import { upgradeBackupV2 } from '../src/application/backupLegacy.js';
import { fromBackupDto, toBackupDto } from '../src/infrastructure/mappers.js';

const empty = { users: [], categories: [], products: [], images: [], invoices: [], items: [], messages: [] };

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
    const rows = fromBackupDto({ ...empty, version: 3, categories: [{ id: 'light', name: 'Light' }] });

    expect(rows.settings).toBeUndefined();
    expect(rows.categories[0].partnerDiscount).toBeUndefined();
  });
});

describe('backup versions', () => {
  const legacy = {
    version: 2,
    users: [
      {
        id: 1,
        name: 'Admin',
        email: 'a@x.ua',
        role: 'admin',
        company_name: 'HQ',
        active: 1,
        created_at: '2026-01-01T00:00:00.000Z',
        password_hash: 'hash',
      },
    ],
    categories: [{ id: 'light', name: 'Light', partner_discount: 5 }],
    products: [
      { id: 1, sku: 'A', barcode: 'B', name: 'Lamp', category_id: 'light', badge: 'none', price: '10.00', old_price: null, stock: 2, created_at: null },
    ],
    images: [{ id: 1, product_id: 1, url: '/uploads/a.jpg', is_main: 1 }],
    invoices: [
      { id: 'INV-1', type: 'outgoing', status: 'new', counterparty: 'Ivan', user_id: null, total: '20.00', created_at: null },
    ],
    items: [{ id: 1, invoice_id: 'INV-1', product_id: 1, qty: 2, price: '10.00' }],
    messages: [{ id: 1, from_name: 'Admin', to_role: 'storekeeper', text: 'Hi', created_at: null }],
    settings: [{ id: 1, low_stock_threshold: 4 }],
  };

  test('accepts the current and the previous format only', () => {
    expect(isRestorableBackup({ ...empty, version: 3 })).toBeTrue();
    expect(isRestorableBackup({ ...empty, version: 2 })).toBeTrue();
    expect(isRestorableBackup({ ...empty, version: 1 })).toBeFalse();
    expect(isRestorableBackup({ version: 3, users: [] })).toBeFalse();
  });

  test('converts a snake_case copy to camelCase', () => {
    const upgraded = upgradeBackupV2(legacy);

    expect(upgraded.version).toBe(3);
    expect(upgraded.users[0]).toMatchObject({ companyName: 'HQ', passwordHash: 'hash', active: true });
    expect(upgraded.users[0]).not.toHaveProperty('company_name');
    expect(upgraded.images[0]).toEqual({ id: 1, productId: 1, url: '/uploads/a.jpg', isMain: true });
    expect(upgraded.invoices[0]).toMatchObject({ userId: null, createdAt: null });
    expect(upgraded.settings).toEqual([{ id: 1, lowStockThreshold: 4 }]);
  });

  test('restores an old copy through the usual mapper', () => {
    const rows = fromBackupDto(legacy);

    expect(rows.users[0]).toMatchObject({ companyName: 'HQ', passwordHash: 'hash', active: true });
    expect(rows.products[0]).toMatchObject({ categoryId: 'light', oldPrice: null });
    expect(rows.items[0]).toMatchObject({ invoiceId: 'INV-1', productId: 1 });
    expect(normalizeBackup({ ...empty, version: 3 }).version).toBe(3);
  });
});
