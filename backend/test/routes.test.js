import { describe, expect, test } from 'bun:test';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { DuplicateInvoiceIdError } from '../src/application/createInvoice.js';
import { createApp } from '../src/http/app.js';

const SECRET = 'test-secret';

const tokenFor = (role, id = 7) => ({ Authorization: `Bearer ${jwt.sign({ id, name: `User ${role}`, role }, SECRET)}` });
const json = (body, headers = {}) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...headers },
  body: JSON.stringify(body),
});

const product = { id: 1, sku: 'A1', barcode: 'B1', name: 'Lamp', categoryId: 'light', price: 100, stock: 10 };

function buildApp({ frontendOrigin, now, backupFiles = {} } = {}) {
  const calls = { savedBackups: [], restoredUploads: [], restoredTables: [], savedInvoices: [] };
  const invoices = new Map();

  const store = {
    findProduct: async (id) => (id === 1 ? { name: product.name, price: product.price, categoryId: 'light' } : null),
    increaseStock: async () => {},
    reserveStock: async () => true,
    saveInvoice: async (invoice) => {
      calls.savedInvoices.push(invoice);
      invoices.set(invoice.id, {
        ...invoice,
        total: Number(invoice.total),
        createdAt: new Date(0),
        nextStatuses: [],
        items: invoice.items.map((item) => ({ ...item, productName: product.name, price: Number(item.price) })),
      });
    },
  };

  const repos = {
    users: {
      findActiveByEmail: async (email) =>
        email === 'admin@leoshop.ua'
          ? { id: 1, name: 'Admin', email, role: 'admin', companyName: null, passwordHash: bcrypt.hashSync('123456', 4) }
          : null,
      listUsers: async () => [{ id: 1, name: 'Admin', companyName: 'HQ', active: true }],
    },
    invoices: {
      findInvoiceById: async (id) => invoices.get(id) ?? null,
      searchInvoices: async () => [...invoices.values()],
      inInvoiceTransaction: (work) => work(store),
    },
    products: {
      searchProducts: async () => [product],
      createProduct: async () => 5,
      findProductById: async (id) => ({ ...product, id, categoryName: 'Light', badge: 'none', oldPrice: null, images: ['x'] }),
      productExists: async () => true,
      addProductImage: async () => {},
      listImageUrls: async () => [],
    },
    categories: { listCategories: async () => [{ id: 'light', name: 'Light' }] },
    settings: {
      getSettings: async () => ({ lowStockThreshold: 10, partnerDiscounts: {} }),
      updateSettings: async (patch) => patch,
    },
    messages: { listLatestMessages: async () => [], createMessage: async () => 1 },
    backups: {
      dumpTables: async () => ({ version: 3 }),
      restoreTables: async (backup) => calls.restoredTables.push(backup),
    },
    health: { ping: async () => {}, describeDatabase: () => ({ host: 'db' }) },
  };

  const files = {
    saveUpload: () => '/uploads/new.jpg',
    readUpload: (path) => (path === 'ok.jpg' ? { content: Buffer.from('img'), contentType: 'image/jpeg' } : null),
    backups: {
      list: () => ['backup-2', 'backup-1.json'],
      write: (name, content, options) => calls.savedBackups.push({ name, content, options }),
      read: (name) => (name === 'backup-1' ? { safeName: 'backup-1.json', content: JSON.stringify(validBackup) } : null),
      restoreUploads: (name) => calls.restoredUploads.push(name),
      ...backupFiles,
    },
  };

  return { app: createApp({ jwtSecret: SECRET, frontendOrigin, now, repos, files }), calls, repos };
}

const validBackup = { version: 3, users: [], categories: [], products: [], images: [], invoices: [], items: [], messages: [] };

describe('login', () => {
  test('returns a token and the user without the password', async () => {
    const { app } = buildApp();
    const res = await app.request('/api/auth/login', json({ email: 'Admin@leoshop.ua', password: '123456' }));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.token).toBeString();
    expect(body.user).toEqual({ id: 1, name: 'Admin', email: 'admin@leoshop.ua', role: 'admin', companyName: null });
  });

  test('rejects a wrong password', async () => {
    const { app } = buildApp();
    const res = await app.request('/api/auth/login', json({ email: 'admin@leoshop.ua', password: 'nope' }));
    expect(res.status).toBe(401);
  });

  test('limits attempts per minute and recovers after the window', async () => {
    let time = 0;
    const { app } = buildApp({ now: () => time });
    const attempt = () => app.request('/api/auth/login', json({ email: 'x@x.ua', password: 'x' }));

    for (let i = 0; i < 10; i++) expect((await attempt()).status).toBe(401);
    const blocked = await attempt();
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get('Retry-After'))).toBeGreaterThan(0);

    time = 61000;
    expect((await attempt()).status).toBe(401);
  });
});

describe('rate limit keys', () => {
  test('counts every client address separately', async () => {
    const { app } = buildApp();
    const attempt = (ip) =>
      app.request('/api/auth/login', json({ email: 'x@x.ua', password: 'x' }, { 'X-Real-IP': ip }));

    for (let i = 0; i < 10; i++) await attempt('1.1.1.1');
    expect((await attempt('1.1.1.1')).status).toBe(429);
    expect((await attempt('2.2.2.2')).status).toBe(401);
  });

  test('falls back to the last forwarded address', async () => {
    const { app } = buildApp();
    const attempt = (forwarded) =>
      app.request('/api/auth/login', json({ email: 'x@x.ua', password: 'x' }, { 'X-Forwarded-For': forwarded }));

    for (let i = 0; i < 10; i++) await attempt('9.9.9.9, 3.3.3.3');
    expect((await attempt('8.8.8.8, 3.3.3.3')).status).toBe(429);
  });
});

describe('access control', () => {
  test('requires a token and the right role', async () => {
    const { app } = buildApp();

    expect((await app.request('/api/admin/users')).status).toBe(401);
    expect((await app.request('/api/admin/users', { headers: tokenFor('storekeeper') })).status).toBe(403);
    expect((await app.request('/api/admin/users', { headers: tokenFor('admin') })).status).toBe(200);
  });

  test('has no endpoint for switching the database', async () => {
    const { app } = buildApp();
    const res = await app.request('/api/admin/db-config', { method: 'PATCH', headers: tokenFor('admin') });
    expect(res.status).toBe(404);
  });
});

describe('invoices', () => {
  const order = { type: 'outgoing', counterparty: 'Ivan', items: [{ productId: 1, qty: 2 }] };

  test('lets a guest place an order and returns the whole invoice', async () => {
    const { app, calls } = buildApp();
    const res = await app.request('/api/invoices', json(order));
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body).toMatchObject({ type: 'outgoing', status: 'new', userId: null, total: 200, counterparty: 'Ivan' });
    expect(body.items[0]).toMatchObject({ productName: 'Lamp', qty: 2, price: 100 });
    expect(calls.savedInvoices[0]).toMatchObject({ total: '200.00' });
  });

  test.each([
    [{ ...order, items: [] }, 400, 'Додайте хоча б один товар'],
    [{ ...order, counterparty: '' }, 400, 'Вкажіть ПІБ або телефон'],
    [{ ...order, counterparty: 'x'.repeat(181) }, 400, 'ПІБ або телефон перевищує 180 символів'],
    [{ ...order, type: 'incoming' }, 403, 'Прихідну накладну може створити лише комірник або адміністратор'],
  ])('rejects %o', async (body, status, error) => {
    const { app } = buildApp();
    const res = await app.request('/api/invoices', json(body));

    expect(res.status).toBe(status);
    expect((await res.json()).error).toBe(error);
  });

  test('reports an unknown product as a client error', async () => {
    const { app } = buildApp();
    const res = await app.request('/api/invoices', json({ ...order, items: [{ productId: 99, qty: 1 }] }));
    expect(res.status).toBe(400);
  });

  test('retries on a duplicate number through the transaction helper', async () => {
    const { app, repos } = buildApp();
    let attempts = 0;
    const original = repos.invoices.inInvoiceTransaction;
    repos.invoices.inInvoiceTransaction = (work) => {
      if (++attempts === 1) throw new DuplicateInvoiceIdError();
      return original(work);
    };

    expect((await app.request('/api/invoices', json(order))).status).toBe(201);
    expect(attempts).toBe(2);
  });
});

describe('tracking', () => {
  test('hides invoices of registered users and limits the lookups', async () => {
    let time = 0;
    const { app, repos } = buildApp({ now: () => time });
    await repos.invoices.inInvoiceTransaction((store) =>
      store.saveInvoice({ id: 'INV-1', type: 'outgoing', status: 'new', counterparty: 'Ivan', userId: null, total: '1.00', items: [] }),
    );
    await repos.invoices.inInvoiceTransaction((store) =>
      store.saveInvoice({ id: 'INV-2', type: 'outgoing', status: 'new', counterparty: 'Ivan', userId: 3, total: '1.00', items: [] }),
    );

    expect((await app.request('/api/orders/INV-1')).status).toBe(200);
    expect((await app.request('/api/orders/INV-2')).status).toBe(404);

    for (let i = 0; i < 28; i++) await app.request('/api/orders/INV-1');
    expect((await app.request('/api/orders/INV-1')).status).toBe(429);

    time = 61000;
    expect((await app.request('/api/orders/INV-1')).status).toBe(200);
  });
});

describe('products', () => {
  const body = { sku: 'N1', barcode: 'N2', name: 'New lamp', categoryId: 'light', price: 10 };

  test('creates a product and returns it whole', async () => {
    const { app } = buildApp();
    const res = await app.request('/api/products', json(body, tokenFor('storekeeper')));

    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({ id: 5, categoryName: 'Light', badge: 'none', price: 100 });
  });

  test('rejects too long values and unauthorised users', async () => {
    const { app } = buildApp();
    const long = await app.request('/api/products', json({ ...body, name: 'x'.repeat(256) }, tokenFor('admin')));

    expect(long.status).toBe(400);
    expect((await long.json()).error).toBe('Назва перевищує 255 символів');
    expect((await app.request('/api/products', json(body, tokenFor('partner')))).status).toBe(403);
    expect((await app.request('/api/products', json(body))).status).toBe(401);
  });

  test('lets only staff change the badge to a known one', async () => {
    const { app, repos } = buildApp();
    const changed = [];
    repos.products.updateProductBadge = async (id, badge) => changed.push([id, badge]);
    const patch = (badge, role) =>
      app.request('/api/products/1/badge', { ...json({ badge }, tokenFor(role)), method: 'PATCH' });

    expect((await patch('hit', 'storekeeper')).status).toBe(200);
    expect((await patch('gold', 'admin')).status).toBe(400);
    expect((await patch('hit', 'partner')).status).toBe(403);
    expect(changed).toEqual([[1, 'hit']]);
  });

  test('saves uploaded photos and attaches them to the product', async () => {
    const { app, repos } = buildApp();
    const attached = [];
    repos.products.addProductImage = async (productId, url) => attached.push([productId, url]);
    const form = new FormData();
    form.append('photos', new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], 'lamp.jpg', { type: 'image/jpeg' }));

    const res = await app.request('/api/products/1/images', { method: 'POST', headers: tokenFor('storekeeper'), body: form });

    expect(res.status).toBe(201);
    expect((await res.json()).uploaded).toEqual(['/uploads/new.jpg']);
    expect(attached).toEqual([[1, '/uploads/new.jpg']]);
  });
});

describe('messages', () => {
  test('answers in camelCase and rejects long texts', async () => {
    const { app } = buildApp();
    const ok = await app.request('/api/messages', json({ text: 'Hi', toRole: 'partner' }, tokenFor('admin')));
    const long = await app.request('/api/messages', json({ text: 'x'.repeat(2001) }, tokenFor('admin')));

    expect(await ok.json()).toEqual({ id: 1, fromName: 'User admin', toRole: 'partner', text: 'Hi' });
    expect(long.status).toBe(400);
  });
});

describe('backups', () => {
  test('lists, downloads and restores a copy together with its photos', async () => {
    const { app, calls } = buildApp();
    const headers = tokenFor('admin');

    expect(await (await app.request('/api/admin/backups', { headers })).json()).toEqual([
      { fileName: 'backup-2' },
      { fileName: 'backup-1.json' },
    ]);

    const download = await app.request('/api/admin/backups/backup-1', { headers });
    expect(download.headers.get('Content-Disposition')).toContain('backup-1.json');

    const restore = await app.request('/api/admin/backups/backup-1/restore', { method: 'POST', headers });
    expect(restore.status).toBe(200);
    expect(calls.restoredTables).toHaveLength(1);
    expect(calls.restoredUploads).toEqual(['backup-1']);
    expect((await app.request('/api/admin/backups/missing/restore', { method: 'POST', headers })).status).toBe(404);
  });

  test('stores a created copy with photos and an uploaded one without', async () => {
    const { app, calls } = buildApp();
    const headers = tokenFor('admin');

    await app.request('/api/admin/backups', { method: 'POST', headers });
    const uploaded = await app.request('/api/admin/backups/upload', json(validBackup, headers));

    expect(uploaded.status).toBe(201);
    expect(calls.savedBackups.map((saved) => saved.options)).toEqual([{ withUploads: true }, { withUploads: false }]);
  });

  test('refuses an incomplete uploaded file and non-admins', async () => {
    const { app, calls } = buildApp();

    const broken = await app.request('/api/admin/backups/upload', json({ version: 3, users: [] }, tokenFor('admin')));
    expect(broken.status).toBe(400);
    expect(calls.savedBackups).toHaveLength(0);

    expect((await app.request('/api/admin/backups/upload', json(validBackup, tokenFor('storekeeper')))).status).toBe(403);
  });
});

describe('service endpoints', () => {
  test('reports the database state', async () => {
    const { app, repos } = buildApp();
    expect((await app.request('/api/health')).status).toBe(200);

    repos.health.ping = async () => {
      throw new Error('down');
    };
    expect((await app.request('/api/health')).status).toBe(503);
  });

  test('allows only the configured front end origin', async () => {
    const { app } = buildApp({ frontendOrigin: 'https://shop.example' });
    const res = await app.request('/api/categories', { headers: { Origin: 'https://shop.example' } });
    expect(res.headers.get('access-control-allow-origin')).toBe('https://shop.example');

    const open = buildApp().app;
    expect((await open.request('/api/categories')).headers.get('access-control-allow-origin')).toBe('*');
  });

  test('serves uploaded photos safely', async () => {
    const { app } = buildApp();
    const res = await app.request('/uploads/ok.jpg');

    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('image/jpeg');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect((await app.request('/uploads/missing.jpg')).status).toBe(404);
    expect((await app.request('/uploads/%E0%A4%A.jpg')).status).toBe(404);
  });
});
