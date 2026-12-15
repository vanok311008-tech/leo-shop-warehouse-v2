import { describe, expect, test } from 'bun:test';
import { parseCatalogRows, parseCsv } from '../src/application/catalogImport/csv.js';
import { toBadge, toEntry, toPrices } from '../src/application/catalogImport/mapping.js';
import { selectProducts } from '../src/application/catalogImport/selection.js';

const row = (patch = {}) => ({
  id: 'A1',
  title: 'Lamp',
  product_type: 'Home > Light',
  price: '100 UAH',
  sale_price: '',
  availability: 'in stock',
  item_group_id: '',
  image_link: 'https://example.com/a.jpg',
  additional_image_links: '',
  ...patch,
});

const noPhoto = () => null;

describe('csv parsing', () => {
  test('handles quotes, escaped quotes, line breaks inside fields, CRLF and BOM', () => {
    const text = '﻿id,title,note\r\n1,"Lamp, big","say ""hi""\nthere"\r\n2,Plain,\r\n';
    expect(parseCsv(text)).toEqual([
      { id: '1', title: 'Lamp, big', note: 'say "hi"\nthere' },
      { id: '2', title: 'Plain', note: '' },
    ]);
  });

  test('keeps the last record without a trailing newline', () => {
    expect(parseCsv('id,title\n1,A\n2,B')).toEqual([
      { id: '1', title: 'A' },
      { id: '2', title: 'B' },
    ]);
  });

  test('returns nothing for empty input', () => {
    expect(parseCsv('')).toEqual([]);
  });

  test('drops rows without id, title or a valid price', () => {
    const text = 'id,title,price,sale_price\n1,A,10 UAH,\n,B,10 UAH,\n3,,10 UAH,\n4,D,free,\n';
    expect(parseCatalogRows(text).map((r) => r.id)).toEqual(['1']);
  });
});

describe('prices and badge', () => {
  test('parses currency suffix and uses sale price as current', () => {
    expect(toPrices(row({ price: '360 UAH', sale_price: '264 UAH' }))).toEqual({ price: 264, oldPrice: 360 });
  });

  test('has no old price without a discount', () => {
    expect(toPrices(row())).toEqual({ price: 100, oldPrice: null });
    expect(toPrices(row({ sale_price: '120 UAH' }))).toEqual({ price: 120, oldPrice: null });
  });

  test('marks discounted products as sale and the rest as none', () => {
    expect(toBadge(row({ sale_price: '80 UAH' }))).toBe('sale');
    expect(toBadge(row())).toBe('none');
  });
});

describe('product entry', () => {
  test('puts the stored image first and drops oversized urls', () => {
    const entry = toEntry(
      row({ additional_image_links: `https://x/1.jpg; ${'https://x/'.padEnd(600, 'a')}` }),
      '/uploads/catalog/a.jpg',
    );
    expect(entry.imageUrls).toEqual(['/uploads/catalog/a.jpg', 'https://x/1.jpg']);
    expect(entry.product).toMatchObject({ sku: 'A1', barcode: 'A1', stock: 25, badge: 'none' });
  });

  test('gives out-of-stock products zero stock', () => {
    expect(toEntry(row({ availability: 'out of stock' }), null).product.stock).toBe(0);
  });
});

describe('selection', () => {
  test('removes duplicates by title, group and photo', () => {
    const rows = [
      row({ id: '1', title: 'Lamp' }),
      row({ id: '2', title: 'lamp!' }),
      row({ id: '3', title: 'Other', item_group_id: 'g' }),
      row({ id: '4', title: 'Third', item_group_id: 'g' }),
      row({ id: '5', title: 'Fourth' }),
      row({ id: '6', title: 'Fifth' }),
    ];
    const photoHash = (r) => (['5', '6'].includes(r.id) ? 'same' : null);
    expect(selectProducts(rows, { photoHash }).map((r) => r.id)).toEqual(['1', '3', '5']);
  });

  test('prefers in-stock rows and rows without a slash in the id', () => {
    const rows = [
      row({ id: '1', title: 'A', availability: 'out of stock' }),
      row({ id: '2/x', title: 'B' }),
      row({ id: '3', title: 'C' }),
    ];
    expect(selectProducts(rows, { photoHash: noPhoto }).map((r) => r.id)).toEqual(['3', '2/x', '1']);
  });

  test('spreads the limit evenly across categories', () => {
    const rows = [
      ...['1', '2', '3', '4'].map((id) => row({ id, title: `Big ${id}`, product_type: 'Big' })),
      row({ id: '5', title: 'Small', product_type: 'Small' }),
    ];
    const selected = selectProducts(rows, { photoHash: noPhoto, limit: 3 }).map((r) => r.id);
    expect(selected).toEqual(['1', '5', '2']);
  });
});
