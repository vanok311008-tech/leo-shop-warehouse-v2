import { afterAll, expect, test } from 'bun:test';

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const { useCatalog } = await import('../src/application/useCatalog.js');

const realFetch = globalThis.fetch;
const all = [
  { id: 1, name: 'Lamp', stock: 2 },
  { id: 2, name: 'Thermos', stock: 50 },
];

afterAll(() => {
  globalThis.fetch = realFetch;
});

test('catalog filters do not narrow the warehouse stock', async () => {
  globalThis.fetch = async (url) => Response.json(url.includes('q=') ? [all[1]] : all);
  const { products, stockProducts, lowStockProducts, searchQuery, refreshProducts } = useCatalog();

  searchQuery.value = 'thermos';
  await refreshProducts();

  expect(products.value).toEqual([all[1]]);
  expect(stockProducts.value).toEqual(all);
  expect(lowStockProducts.value).toEqual([all[0]]);
});
