import { describe, expect, test } from 'bun:test';
import { isRestorableBackup, BACKUP_VERSION } from '../src/application/backup.js';
import { createInvoiceNumber } from '../src/application/invoiceNumber.js';
import { detectImageExtension, toRelativeUploadUrl } from '../src/application/productImage.js';
import { parseProductInput } from '../src/application/productInput.js';

const product = { sku: 'A1', barcode: '482', name: 'Lamp', categoryId: 'light', price: '10.50' };

describe('product input', () => {
  test('converts numeric strings and fills defaults', () => {
    expect(parseProductInput(product).data).toMatchObject({ price: 10.5, oldPrice: null, stock: 0, badge: 'none' });
  });

  test.each([{ price: -1 }, { oldPrice: -1 }, { stock: -1 }, { stock: 1.5 }, { badge: 'x' }, { name: '' }])(
    'rejects %o',
    (patch) => {
      expect(parseProductInput({ ...product, ...patch }).error).toBeString();
    }
  );
});

describe('product text limits', () => {
  test.each([
    [{ sku: 'x'.repeat(61) }, 'Артикул перевищує 60 символів'],
    [{ barcode: 'x'.repeat(61) }, 'Штрих-код перевищує 60 символів'],
    [{ name: 'x'.repeat(256) }, 'Назва перевищує 255 символів'],
    [{ categoryId: 'x'.repeat(61) }, 'Ідентифікатор категорії перевищує 60 символів'],
  ])('rejects %o', (patch, message) => {
    expect(parseProductInput({ ...product, ...patch }).error).toBe(message);
  });

  test('accepts values exactly at the limit', () => {
    expect(parseProductInput({ ...product, name: 'x'.repeat(255) }).error).toBeUndefined();
  });
});

describe('product images', () => {
  test('detects the type by signature', () => {
    expect(detectImageExtension(Buffer.from([0xff, 0xd8, 0xff, 0]))).toBe('.jpg');
    expect(detectImageExtension(Buffer.from('<svg/>'))).toBeNull();
  });

  test('strips only local upload origins', () => {
    expect(toRelativeUploadUrl('http://localhost:4000/uploads/a.jpg')).toBe('/uploads/a.jpg');
    expect(toRelativeUploadUrl('https://cdn.example.com/uploads/a.jpg')).toBe('https://cdn.example.com/uploads/a.jpg');
  });
});

test('invoice number holds the Unix time in seconds and two letters', () => {
  expect(createInvoiceNumber(new Date('2026-12-13T00:00:00Z'))).toMatch(/^INV-1797120000-[A-Z]{2}$/);
});

test('a backup needs the current version and every table', () => {
  const tables = ['users', 'categories', 'products', 'images', 'invoices', 'items', 'messages'];
  const backup = { version: BACKUP_VERSION, ...Object.fromEntries(tables.map((table) => [table, []])) };

  expect(isRestorableBackup(backup)).toBeTrue();
  expect(isRestorableBackup({ ...backup, items: undefined })).toBeFalse();
  expect(isRestorableBackup({ ...backup, version: 1 })).toBeFalse();
});
