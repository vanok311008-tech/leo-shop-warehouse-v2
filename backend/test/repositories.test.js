import { beforeEach, describe, expect, mock, test } from 'bun:test';
import { Prisma } from '@prisma/client';

const log = [];
let fakeTx;

const record = (name, result) => async (args) => {
  log.push([name, args]);
  return typeof result === 'function' ? result(args) : result;
};

function table(name, results = {}) {
  return new Proxy(
    {},
    { get: (_, method) => record(`${name}.${method}`, results[method] ?? undefined) },
  );
}

const fakeClient = {
  $transaction: async (work) => (typeof work === 'function' ? work(fakeTx) : Promise.all(work)),
  user: table('user', { findMany: [] }),
  category: table('category', { findMany: [{ id: 'light', partnerDiscount: 15 }] }),
  product: table('product'),
  productImage: table('productImage'),
  invoice: table('invoice'),
  invoiceItem: table('invoiceItem'),
  systemMessage: table('systemMessage'),
  warehouseSettings: table('warehouseSettings'),
};

mock.module('../src/infrastructure/prisma.js', () => ({
  getPrisma: () => fakeClient,
  getDbConfig: () => ({ host: 'db', port: 3306, user: 'leo', password: 'secret', database: 'shop' }),
}));

const invoices = await import('../src/infrastructure/repositories/invoices.js');
const backups = await import('../src/infrastructure/repositories/backups.js');
const catalog = await import('../src/infrastructure/repositories/catalog.js');
const settings = await import('../src/infrastructure/repositories/settings.js');
const health = await import('../src/infrastructure/repositories/health.js');
const products = await import('../src/infrastructure/repositories/products.js');
const { DuplicateInvoiceIdError } = await import('../src/application/createInvoice.js');

const calls = (name) => log.filter(([called]) => called === name).map(([, args]) => args);

beforeEach(() => {
  log.length = 0;
  fakeTx = {
    product: table('product', { updateMany: { count: 1 }, findUnique: { name: 'Lamp', price: '19.99', categoryId: 'light' } }),
    invoice: table('invoice'),
    category: table('category', { findMany: [{ id: 'light', partnerDiscount: 15 }] }),
    invoiceItem: table('invoiceItem'),
    productImage: table('productImage'),
    systemMessage: table('systemMessage'),
    user: table('user'),
    warehouseSettings: table('warehouseSettings'),
  };
});

describe('invoice store', () => {
  test('reads a price as an exact number', async () => {
    const product = await invoices.inInvoiceTransaction((store) => store.findProduct(1));
    expect(product).toEqual({ name: 'Lamp', price: 19.99, categoryId: 'light' });
  });

  test('reserves stock with the condition inside the same statement', async () => {
    const reserved = await invoices.inInvoiceTransaction((store) => store.reserveStock(4, 3));

    expect(reserved).toBeTrue();
    expect(calls('product.updateMany')[0]).toEqual({ where: { id: 4, stock: { gte: 3 } }, data: { stock: { decrement: 3 } } });
  });

  test('refuses when no row matched the stock condition', async () => {
    fakeTx.product = table('product', { updateMany: { count: 0 } });
    expect(await invoices.inInvoiceTransaction((store) => store.reserveStock(4, 3))).toBeFalse();
  });

  test('turns a unique violation into a duplicate number error', async () => {
    fakeTx.invoice = {
      create: async () => {
        throw new Prisma.PrismaClientKnownRequestError('duplicate', { code: 'P2002', clientVersion: 'test' });
      },
    };
    await expect(invoices.inInvoiceTransaction((store) => store.saveInvoice({ id: 'INV-1', items: [] }))).rejects.toBeInstanceOf(
      DuplicateInvoiceIdError,
    );
  });

  test('passes other database errors through', async () => {
    fakeTx.invoice = {
      create: async () => {
        throw new Error('connection lost');
      },
    };
    await expect(invoices.inInvoiceTransaction((store) => store.saveInvoice({ id: 'INV-1', items: [] }))).rejects.toThrow(
      'connection lost',
    );
  });

  test('moves the status only from the expected one', async () => {
    fakeTx.invoice = table('invoice', { updateMany: { count: 0 } });
    expect(await invoices.inInvoiceTransaction((store) => store.moveStatus('INV-1', 'new', 'shipped'))).toBeFalse();
    expect(calls('invoice.updateMany')[0]).toEqual({ where: { id: 'INV-1', status: 'new' }, data: { status: 'shipped' } });
  });
});

describe('restoring a backup', () => {
  const backup = {
    version: 3,
    users: [{ id: 1, name: 'A', email: 'a@x.ua', passwordHash: 'h', role: 'admin', companyName: null, active: true, createdAt: null }],
    categories: [{ id: 'light', name: 'Light' }],
    products: [],
    images: [],
    invoices: [],
    items: [],
    messages: [],
  };

  test('deletes children before parents and inserts parents first', async () => {
    await backups.restoreTables(backup);
    const order = log.map(([name]) => name).filter((name) => /deleteMany|createMany/.test(name));

    expect(order.indexOf('invoiceItem.deleteMany')).toBeLessThan(order.indexOf('invoice.deleteMany'));
    expect(order.indexOf('productImage.deleteMany')).toBeLessThan(order.indexOf('product.deleteMany'));
    expect(order.indexOf('product.deleteMany')).toBeLessThan(order.indexOf('category.deleteMany'));
    expect(order.indexOf('user.createMany')).toBeLessThan(order.indexOf('invoice.createMany'));
    expect(order.indexOf('category.createMany')).toBeLessThan(order.indexOf('product.createMany'));
  });

  test('keeps the current partner discount for copies that lack it', async () => {
    await backups.restoreTables(backup);
    expect(calls('category.createMany')[0].data).toEqual([{ id: 'light', name: 'Light', partnerDiscount: 15 }]);
  });
});

describe('catalog import', () => {
  test('counts products', async () => {
    fakeClient.product = table('product', { count: 3 });
    expect(await catalog.countProducts()).toBe(3);
  });

  test('creates categories and products, then removes empty generated categories', async () => {
    const entries = [
      { category: { id: 'cat-1', name: 'Home' }, product: { sku: 'A1' }, imageUrls: ['/uploads/catalog/a.jpg', 'https://x/b.jpg'] },
    ];
    await catalog.applyCatalogImport({ entries, removableCategoryIds: ['toys'], generatedCategoryPrefix: 'cat-' });

    expect(calls('category.createMany')[0]).toEqual({ data: [{ id: 'cat-1', name: 'Home' }], skipDuplicates: true });
    expect(calls('product.create')[0].data.images.create).toEqual([
      { url: '/uploads/catalog/a.jpg', isMain: true },
      { url: 'https://x/b.jpg', isMain: false },
    ]);
    expect(calls('category.deleteMany')[0].where).toEqual({
      OR: [{ id: { in: ['toys'] } }, { id: { startsWith: 'cat-' } }],
      products: { none: {} },
    });
  });
});

describe('product photos', () => {
  test('makes a photo main only when the product has none', async () => {
    for (const count of [0, 1]) {
      fakeClient.productImage = table('productImage', { count });
      await products.addProductImage(5, '/uploads/a.jpg');
    }

    expect(calls('productImage.create').map((args) => args.data.isMain)).toEqual([true, false]);
  });
});

describe('settings', () => {
  test('writes the threshold and replaces the discounts in one transaction', async () => {
    fakeTx.warehouseSettings = table('warehouseSettings', { upsert: {}, findUnique: { lowStockThreshold: 4 } });
    fakeClient.warehouseSettings = table('warehouseSettings', { findUnique: { lowStockThreshold: 4 } });
    fakeClient.category = table('category', { findMany: [] });

    await settings.updateSettings({ lowStockThreshold: 4, partnerDiscounts: { light: 10 } });

    expect(calls('warehouseSettings.upsert')[0]).toMatchObject({ update: { lowStockThreshold: 4 } });
    expect(calls('category.updateMany').map((args) => args.data.partnerDiscount)).toEqual([0, 10]);
  });
});

describe('health', () => {
  test('hides the database password', () => {
    expect(health.describeDatabase()).toEqual({ host: 'db', port: 3306, user: 'leo', database: 'shop', password: '***' });
  });
});
