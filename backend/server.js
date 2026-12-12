require('dotenv').config();
const { Hono } = require('hono');
const { cors } = require('hono/cors');
const { bodyLimit } = require('hono/body-limit');
const { serve } = require('@hono/node-server');
const { serveStatic } = require('@hono/node-server/serve-static');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { v4: uuidv4 } = require('uuid');
const { createInvoice, InvoiceError, isProductId } = require('./src/application/createInvoice');
const { detectImageExtension, MAX_IMAGE_BYTES, MAX_UPLOAD_BYTES } = require('./src/application/productImage');
const { parseProductInput } = require('./src/application/productInput');
const { changeInvoiceStatus, StatusError } = require('./src/application/invoiceStatus');
const { isRestorableBackup } = require('./src/application/backup');
const { getDbConfig, reconnect } = require('./src/infrastructure/prisma');
const { seedDatabase } = require('./src/infrastructure/seed');
const { describeProductError } = require('./src/infrastructure/errors');
const users = require('./src/infrastructure/repositories/users');
const categories = require('./src/infrastructure/repositories/categories');
const products = require('./src/infrastructure/repositories/products');
const invoices = require('./src/infrastructure/repositories/invoices');
const messages = require('./src/infrastructure/repositories/messages');
const backups = require('./src/infrastructure/repositories/backups');

const app = new Hono();
const PORT = Number(process.env.PORT || 4000);
const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  console.error('JWT_SECRET is not set');
  process.exit(1);
}

const UPLOAD_DIR = path.join(__dirname, 'uploads');
const BACKUP_DIR = path.join(__dirname, 'backups');
const CONFIG_FILE = process.env.CONFIG_FILE || path.join(__dirname, 'warehouse-config.json');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });
fs.mkdirSync(BACKUP_DIR, { recursive: true });

let warehouseConfig = {
  lowStockThreshold: 10,
};

if (fs.existsSync(CONFIG_FILE)) {
  try {
    const parsed = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
    if (Number.isInteger(Number(parsed.lowStockThreshold)) && Number(parsed.lowStockThreshold) >= 0) {
      warehouseConfig.lowStockThreshold = Number(parsed.lowStockThreshold);
    }
  } catch {
    // keep default config
  }
} else {
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(warehouseConfig, null, 2));
}

function saveWarehouseConfig() {
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(warehouseConfig, null, 2));
}

app.use('*', cors());
app.use('/uploads/*', async (c, next) => {
  if (!/\.(jpe?g|png|webp|gif)$/i.test(c.req.path)) return c.notFound();
  c.header('X-Content-Type-Options', 'nosniff');
  await next();
});
app.use('/uploads/*', serveStatic({ root: './uploads', rewriteRequestPath: (p) => p.replace(/^\/uploads/, '') }));

async function getOptionalUser(c) {
  const auth = c.req.header('Authorization');
  if (!auth || !auth.startsWith('Bearer ')) return null;
  try {
    return jwt.verify(auth.slice(7), JWT_SECRET);
  } catch {
    return null;
  }
}

async function requireAuth(c, next) {
  const user = await getOptionalUser(c);
  if (!user) return c.json({ error: 'Authentication required' }, 401);
  c.set('user', user);
  await next();
}

function requireRole(...roles) {
  return async (c, next) => {
    const user = c.get('user');
    if (!user || !roles.includes(user.role)) {
      return c.json({ error: 'Forbidden for current role' }, 403);
    }
    await next();
  };
}

app.post('/api/auth/login', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');

  const user = await users.findActiveByEmail(email);
  if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
    return c.json({ error: 'Invalid credentials' }, 401);
  }

  const token = jwt.sign({ id: user.id, name: user.name, role: user.role }, JWT_SECRET, { expiresIn: '12h' });
  return c.json({
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role, companyName: user.companyName },
  });
});

app.get('/api/config', async (c) => {
  return c.json({ lowStockThreshold: warehouseConfig.lowStockThreshold });
});

app.get('/api/categories', async (c) => {
  return c.json(await categories.listCategories());
});

app.get('/api/products', async (c) => {
  const q = String(c.req.query('q') || '').trim().toLowerCase();
  const category = String(c.req.query('category') || '').trim();
  const badge = String(c.req.query('badge') || '').trim();

  return c.json(await products.searchProducts({ q, category, badge }));
});

app.post('/api/products', requireAuth, requireRole('storekeeper', 'admin'), async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const { data, error } = parseProductInput(body);
  if (error) return c.json({ error }, 400);

  try {
    const defaultImg = 'https://placehold.co/600x600/f4f6f8/82b53f?text=Leo+Shop+Product';
    const id = await products.createProduct(data, defaultImg);
    const { sku, barcode, name } = data;

    return c.json({ id, sku, barcode, name, images: [defaultImg] }, 201);
  } catch (err) {
    console.error('Product create error:', err.message);
    return c.json({ error: describeProductError(err) }, 400);
  }
});

const limitUploadSize = bodyLimit({
  maxSize: MAX_UPLOAD_BYTES,
  onError: (c) => c.json({ error: 'Upload is larger than 25 MB' }, 413),
});

// Upload multiple photos for one product
app.post('/api/products/:id/images', requireAuth, requireRole('storekeeper', 'admin'), limitUploadSize, async (c) => {
  const productId = Number(c.req.param('id'));
  if (!isProductId(productId) || !(await products.productExists(productId))) {
    return c.json({ error: 'Product not found' }, 404);
  }

  const formData = await c.req.formData().catch(() => null);
  if (!formData) return c.json({ error: 'Invalid multipart form data' }, 400);

  const files = formData.getAll('photos').filter((f) => typeof f === 'object' && typeof f.arrayBuffer === 'function');
  if (!files.length) return c.json({ error: 'No photos uploaded (field name: photos)' }, 400);

  if (files.some((file) => file.size > MAX_IMAGE_BYTES)) {
    return c.json({ error: 'Each photo must be at most 5 MB' }, 413);
  }

  const photos = [];
  for (const file of files) {
    const buffer = Buffer.from(await file.arrayBuffer());
    const ext = detectImageExtension(buffer);
    if (!ext) return c.json({ error: 'Only JPEG, PNG, WEBP and GIF images are allowed' }, 400);
    photos.push({ buffer, ext });
  }

  const host = c.req.header('host') || `localhost:${PORT}`;
  const proto = c.req.header('x-forwarded-proto') || 'http';
  const savedUrls = [];

  for (const { buffer, ext } of photos) {
    const fileName = `${Date.now()}-${uuidv4()}${ext}`;
    fs.writeFileSync(path.join(UPLOAD_DIR, fileName), buffer);
    const url = `${proto}://${host}/uploads/${fileName}`;
    await products.addProductImage(productId, url);
    savedUrls.push(url);
  }

  return c.json({ uploaded: savedUrls, images: await products.listImageUrls(productId) }, 201);
});

app.get('/api/invoices', requireAuth, requireRole('partner', 'storekeeper', 'admin'), async (c) => {
  const user = c.get('user');
  const typeFilter = String(c.req.query('type') || '').trim();
  const q = String(c.req.query('q') || '').trim().toLowerCase();
  const type = typeFilter === 'incoming' || typeFilter === 'outgoing' ? typeFilter : '';

  const userId = user.role === 'partner' ? user.id : undefined;

  return c.json(await invoices.searchInvoices({ type, q, userId }));
});

app.post('/api/invoices', async (c) => {
  const user = await getOptionalUser(c);
  const body = await c.req.json().catch(() => ({}));
  const type = body.type === 'incoming' ? 'incoming' : 'outgoing';
  const counterparty = String(body.counterparty || (user ? user.name : 'Guest Customer')).trim();
  const items = Array.isArray(body.items) ? body.items : [];

  if (!items.length) return c.json({ error: 'Invoice items are required' }, 400);
  if (type === 'incoming' && (!user || !['storekeeper', 'admin'].includes(user.role))) {
    return c.json({ error: 'Only storekeeper or admin can create incoming invoices' }, 403);
  }

  try {
    const invoice = await createInvoice(invoices.inInvoiceTransaction, {
      type,
      counterparty,
      userId: user ? user.id : null,
      items,
    });
    return c.json(invoice, 201);
  } catch (err) {
    if (err instanceof InvoiceError) return c.json({ error: err.message }, 400);
    console.error('Invoice create error:', err.message);
    return c.json({ error: 'Failed to create invoice' }, 400);
  }
});

app.patch('/api/invoices/:id/status', requireAuth, requireRole('storekeeper', 'admin'), async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const status = String(body.status || '');

  try {
    return c.json(await changeInvoiceStatus(invoices.inInvoiceTransaction, { id, status }));
  } catch (err) {
    if (err instanceof StatusError) return c.json({ error: err.message }, err.httpStatus);
    console.error('Invoice status error:', err.message);
    return c.json({ error: 'Failed to update invoice status' }, 500);
  }
});

app.get('/api/admin/system', requireAuth, requireRole('admin'), async (c) => {
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const dbConfig = getDbConfig();
  return c.json({
    platform: os.platform(),
    nodeVersion: process.version,
    uptimeSeconds: Math.floor(process.uptime()),
    loadAvg: os.loadavg(),
    memoryUsedMB: Math.round((totalMem - freeMem) / 1024 / 1024),
    memoryTotalMB: Math.round(totalMem / 1024 / 1024),
    lowStockThreshold: warehouseConfig.lowStockThreshold,
    dbConfig: { ...dbConfig, password: dbConfig.password ? '***' : '(empty)' },
  });
});

app.patch('/api/admin/warehouse-config', requireAuth, requireRole('admin'), async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const threshold = Number(body.lowStockThreshold);
  if (!Number.isInteger(threshold) || threshold < 0) {
    return c.json({ error: 'lowStockThreshold must be a non-negative integer' }, 400);
  }
  warehouseConfig.lowStockThreshold = threshold;
  saveWarehouseConfig();
  return c.json({ lowStockThreshold: warehouseConfig.lowStockThreshold });
});

app.patch('/api/admin/db-config', requireAuth, requireRole('admin'), async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const current = getDbConfig();
  const next = {
    host: body.host ? String(body.host) : current.host,
    port: body.port ? Number(body.port) : current.port,
    user: body.user ? String(body.user) : current.user,
    password: body.password !== undefined ? String(body.password) : current.password,
    database: body.database ? String(body.database) : current.database,
  };
  await reconnect(next);
  await seedDatabase();
  return c.json({ message: 'Database pool updated', dbConfig: { ...next, password: '***' } });
});

app.get('/api/admin/users', requireAuth, requireRole('admin'), async (c) => {
  return c.json(await users.listUsers());
});

app.get('/api/messages', requireAuth, async (c) => {
  return c.json(await messages.listLatestMessages(c.get('user').role));
});

app.post('/api/messages', requireAuth, requireRole('admin'), async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const text = String(body.text || '').trim();
  const toRole = ['admin', 'storekeeper', 'partner'].includes(body.toRole) ? body.toRole : 'storekeeper';
  if (!text) return c.json({ error: 'Message text is required' }, 400);

  const id = await messages.createMessage({ fromName: user.name, toRole, text });
  return c.json({ id, from_name: user.name, to_role: toRole, text }, 201);
});

app.post('/api/admin/backups', requireAuth, requireRole('admin'), async (c) => {
  const tables = await backups.dumpTables();

  const fileName = `backup-${Date.now()}.json`;
  const fullPath = path.join(BACKUP_DIR, fileName);
  fs.writeFileSync(fullPath, JSON.stringify({ createdAt: new Date().toISOString(), ...tables }, null, 2));
  return c.json({ fileName, createdAt: new Date().toISOString() }, 201);
});

app.get('/api/admin/backups', requireAuth, requireRole('admin'), async (c) => {
  const files = fs.readdirSync(BACKUP_DIR).filter((f) => f.endsWith('.json')).sort().reverse();
  return c.json(files.map((fileName) => ({ fileName })));
});

function readBackupFile(fileName) {
  const safeName = path.basename(fileName || '');
  const fullPath = path.join(BACKUP_DIR, safeName);
  if (!safeName.endsWith('.json') || !fs.existsSync(fullPath)) return null;
  return { safeName, content: fs.readFileSync(fullPath, 'utf8') };
}

app.get('/api/admin/backups/:fileName', requireAuth, requireRole('admin'), async (c) => {
  const file = readBackupFile(c.req.param('fileName'));
  if (!file) return c.json({ error: 'Backup file not found' }, 404);
  return new Response(file.content, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="${file.safeName}"`,
    },
  });
});

app.post('/api/admin/backups/:fileName/restore', requireAuth, requireRole('admin'), async (c) => {
  const file = readBackupFile(c.req.param('fileName'));
  if (!file) return c.json({ error: 'Backup file not found' }, 404);

  try {
    const backup = JSON.parse(file.content);
    if (!isRestorableBackup(backup)) {
      return c.json({ error: 'This backup is incomplete and cannot be restored' }, 400);
    }
    await backups.restoreTables(backup);
    return c.json({ fileName: file.safeName });
  } catch (err) {
    console.error('Restore error:', err.message);
    return c.json({ error: 'Failed to restore backup' }, 500);
  }
});

seedDatabase()
  .then(() => {
    serve({ fetch: app.fetch, port: PORT }, () => {
      console.log(`Leo Shop Hono API running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Database init error:', err.message);
    process.exit(1);
  });
