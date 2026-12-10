require('dotenv').config();
const { Hono } = require('hono');
const { cors } = require('hono/cors');
const { serve } = require('@hono/node-server');
const { serveStatic } = require('@hono/node-server/serve-static');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { v4: uuidv4 } = require('uuid');

const app = new Hono();
const PORT = Number(process.env.PORT || 4000);
const JWT_SECRET = process.env.JWT_SECRET || 'leo_shop_warehouse_secret_2026';

const UPLOAD_DIR = path.join(__dirname, 'uploads');
const BACKUP_DIR = path.join(__dirname, 'backups');
const CONFIG_FILE = path.join(__dirname, 'warehouse-config.json');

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

let dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'leo_warehouse',
};

let pool = mysql.createPool({
  ...dbConfig,
  waitForConnections: true,
  connectionLimit: 10,
});

async function rebuildPool() {
  await pool.end().catch(() => {});
  pool = mysql.createPool({
    ...dbConfig,
    waitForConnections: true,
    connectionLimit: 10,
  });
}

async function initDatabase() {
  const conn = await pool.getConnection();
  try {
    await conn.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(120) NOT NULL,
        email VARCHAR(120) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        role ENUM('admin', 'storekeeper', 'partner') NOT NULL DEFAULT 'partner',
        company_name VARCHAR(150) NULL,
        active TINYINT(1) NOT NULL DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS categories (
        id VARCHAR(60) PRIMARY KEY,
        name VARCHAR(120) NOT NULL
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS products (
        id INT AUTO_INCREMENT PRIMARY KEY,
        sku VARCHAR(60) NOT NULL UNIQUE,
        barcode VARCHAR(60) NOT NULL UNIQUE,
        name VARCHAR(255) NOT NULL,
        category_id VARCHAR(60) NOT NULL,
        badge ENUM('none', 'hit', 'sale', 'new') NOT NULL DEFAULT 'none',
        price DECIMAL(10, 2) NOT NULL,
        old_price DECIMAL(10, 2) NULL,
        stock INT NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_prod_cat FOREIGN KEY (category_id) REFERENCES categories(id)
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS product_images (
        id INT AUTO_INCREMENT PRIMARY KEY,
        product_id INT NOT NULL,
        url VARCHAR(500) NOT NULL,
        is_main TINYINT(1) NOT NULL DEFAULT 0,
        CONSTRAINT fk_img_prod FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS invoices (
        id VARCHAR(40) PRIMARY KEY,
        type ENUM('incoming', 'outgoing') NOT NULL,
        status ENUM('new', 'processing', 'shipped', 'completed', 'cancelled') NOT NULL DEFAULT 'new',
        counterparty VARCHAR(180) NOT NULL,
        user_id INT NULL,
        total DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_inv_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS invoice_items (
        id INT AUTO_INCREMENT PRIMARY KEY,
        invoice_id VARCHAR(40) NOT NULL,
        product_id INT NOT NULL,
        qty INT NOT NULL,
        price DECIMAL(10, 2) NOT NULL,
        CONSTRAINT fk_item_inv FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE,
        CONSTRAINT fk_item_prod FOREIGN KEY (product_id) REFERENCES products(id)
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS system_messages (
        id INT AUTO_INCREMENT PRIMARY KEY,
        from_name VARCHAR(120) NOT NULL,
        to_role ENUM('admin', 'storekeeper', 'partner') NOT NULL DEFAULT 'storekeeper',
        text TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    const [[catCount]] = await conn.query('SELECT COUNT(*) AS cnt FROM categories');
    if (catCount.cnt === 0) {
      await conn.query(`
        INSERT INTO categories (id, name) VALUES
        ('blackout', 'Blackout Goods'),
        ('appliances', 'Home Appliances'),
        ('new-year', 'New Year & Christmas'),
        ('garden', 'Garden & Yard'),
        ('kitchen', 'Kitchen & Tableware'),
        ('toys', 'Toys')
      `);
    }

    const [[userCount]] = await conn.query('SELECT COUNT(*) AS cnt FROM users');
    if (userCount.cnt === 0) {
      const hash = bcrypt.hashSync('123456', 10);
      await conn.query(
        `INSERT INTO users (name, email, password_hash, role, company_name) VALUES (?, ?, ?, ?, ?), (?, ?, ?, ?, ?), (?, ?, ?, ?, ?)`,
        [
          'Warehouse Admin', 'admin@leoshop.ua', hash, 'admin', 'Leo Shop HQ',
          'Storekeeper Oleh', 'sklad@leoshop.ua', hash, 'storekeeper', 'Warehouse #1',
          'Partner SvitloTrade', 'partner@leoshop.ua', hash, 'partner', 'SvitloTrade LLC',
        ]
      );
    }

    const [[prodCount]] = await conn.query('SELECT COUNT(*) AS cnt FROM products');
    if (prodCount.cnt === 0) {
      const [r1] = await conn.query(
        `INSERT INTO products (sku, barcode, name, category_id, badge, price, old_price, stock)
         VALUES ('2052523', '4820001205253', 'Sport Water Bottles Set 0.5/1/2L with Time Marker', 'kitchen', 'hit', 302.00, 398.00, 24)`
      );
      const [r2] = await conn.query(
        `INSERT INTO products (sku, barcode, name, category_id, badge, price, old_price, stock)
         VALUES ('BL19T6', '4820001190065', 'Hand Flashlight BL 19 T6 USB Micro', 'blackout', 'new', 240.00, 336.00, 42)`
      );
      const [r3] = await conn.query(
        `INSERT INTO products (sku, barcode, name, category_id, badge, price, old_price, stock)
         VALUES ('34452445', '4820001344524', 'Kids Rechargeable Silicone Night Lamp', 'toys', 'sale', 286.00, 382.00, 6)`
      );

      await conn.query(
        `INSERT INTO product_images (product_id, url, is_main) VALUES
         (?, 'https://placehold.co/600x600/f4f6f8/1b6ec2?text=Bottle+Set+1', 1),
         (?, 'https://placehold.co/600x600/fff5eb/f26522?text=Bottle+Set+2', 0),
         (?, 'https://placehold.co/600x600/eef7e6/82b53f?text=Flashlight+1', 1),
         (?, 'https://placehold.co/600x600/f4f6f8/333333?text=Flashlight+2', 0),
         (?, 'https://placehold.co/600x600/fff9e6/f26522?text=Night+Lamp+1', 1)`,
        [r1.insertId, r1.insertId, r2.insertId, r2.insertId, r3.insertId]
      );
    }

    const [[msgCount]] = await conn.query('SELECT COUNT(*) AS cnt FROM system_messages');
    if (msgCount.cnt === 0) {
      await conn.query(
        `INSERT INTO system_messages (from_name, to_role, text)
         VALUES ('Warehouse Admin', 'storekeeper', 'Check blackout goods stock levels before evening shift.')`
      );
    }
  } finally {
    conn.release();
  }
}

app.use('*', cors());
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

  const [rows] = await pool.query('SELECT * FROM users WHERE email = ? AND active = 1', [email]);
  const user = rows[0];
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return c.json({ error: 'Invalid credentials' }, 401);
  }

  const token = jwt.sign({ id: user.id, name: user.name, role: user.role }, JWT_SECRET, { expiresIn: '12h' });
  return c.json({
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role, companyName: user.company_name },
  });
});

app.get('/api/config', async (c) => {
  return c.json({ lowStockThreshold: warehouseConfig.lowStockThreshold });
});

app.get('/api/categories', async (c) => {
  const [rows] = await pool.query('SELECT * FROM categories ORDER BY name ASC');
  return c.json(rows);
});

app.get('/api/products', async (c) => {
  const q = String(c.req.query('q') || '').trim().toLowerCase();
  const category = String(c.req.query('category') || '').trim();
  const badge = String(c.req.query('badge') || '').trim();

  let sql = `
    SELECT p.*, cat.name AS category_name
    FROM products p
    JOIN categories cat ON cat.id = p.category_id
    WHERE 1=1
  `;
  const params = [];

  if (category) {
    sql += ' AND p.category_id = ?';
    params.push(category);
  }
  if (badge) {
    sql += ' AND p.badge = ?';
    params.push(badge);
  }
  if (q) {
    sql += ' AND (LOWER(p.name) LIKE ? OR LOWER(p.sku) LIKE ? OR LOWER(p.barcode) LIKE ?)';
    const like = `%${q}%`;
    params.push(like, like, like);
  }
  sql += ' ORDER BY p.id DESC';

  const [products] = await pool.query(sql, params);
  if (!products.length) return c.json([]);

  const ids = products.map((p) => p.id);
  const [images] = await pool.query(
    `SELECT * FROM product_images WHERE product_id IN (${ids.map(() => '?').join(',')}) ORDER BY is_main DESC, id ASC`,
    ids
  );

  const imgMap = new Map();
  for (const img of images) {
    if (!imgMap.has(img.product_id)) imgMap.set(img.product_id, []);
    imgMap.get(img.product_id).push(img.url);
  }

  return c.json(
    products.map((p) => ({
      id: p.id,
      sku: p.sku,
      barcode: p.barcode,
      name: p.name,
      categoryId: p.category_id,
      categoryName: p.category_name,
      badge: p.badge,
      price: Number(p.price),
      oldPrice: p.old_price !== null ? Number(p.old_price) : null,
      stock: Number(p.stock),
      images: imgMap.get(p.id) || [],
    }))
  );
});

app.post('/api/products', requireAuth, requireRole('storekeeper', 'admin'), async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const { sku, barcode, name, categoryId, badge = 'none', price, oldPrice = null, stock = 0 } = body;

  if (!sku || !barcode || !name || !categoryId || price === undefined) {
    return c.json({ error: 'Missing required product fields' }, 400);
  }

  try {
    const [res] = await pool.query(
      `INSERT INTO products (sku, barcode, name, category_id, badge, price, old_price, stock)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        String(sku).trim(),
        String(barcode).trim(),
        String(name).trim(),
        String(categoryId).trim(),
        badge,
        Number(price),
        oldPrice !== null && oldPrice !== '' ? Number(oldPrice) : null,
        Number(stock) || 0,
      ]
    );

    const defaultImg = 'https://placehold.co/600x600/f4f6f8/82b53f?text=Leo+Shop+Product';
    await pool.query('INSERT INTO product_images (product_id, url, is_main) VALUES (?, ?, 1)', [res.insertId, defaultImg]);

    return c.json({ id: res.insertId, sku, barcode, name, images: [defaultImg] }, 201);
  } catch (err) {
    return c.json({ error: err.message || 'Failed to create product' }, 400);
  }
});

// Upload multiple photos for one product
app.post('/api/products/:id/images', requireAuth, requireRole('storekeeper', 'admin'), async (c) => {
  const productId = Number(c.req.param('id'));
  const [prods] = await pool.query('SELECT id FROM products WHERE id = ?', [productId]);
  if (!prods.length) return c.json({ error: 'Product not found' }, 404);

  const formData = await c.req.formData().catch(() => null);
  if (!formData) return c.json({ error: 'Invalid multipart form data' }, 400);

  const files = formData.getAll('photos').filter((f) => typeof f === 'object' && typeof f.arrayBuffer === 'function');
  if (!files.length) return c.json({ error: 'No photos uploaded (field name: photos)' }, 400);

  const host = c.req.header('host') || `localhost:${PORT}`;
  const proto = c.req.header('x-forwarded-proto') || 'http';
  const savedUrls = [];

  for (const file of files) {
    const ext = path.extname(file.name || '.jpg').toLowerCase() || '.jpg';
    const fileName = `${Date.now()}-${uuidv4()}${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    fs.writeFileSync(path.join(UPLOAD_DIR, fileName), buffer);
    const url = `${proto}://${host}/uploads/${fileName}`;
    await pool.query('INSERT INTO product_images (product_id, url, is_main) VALUES (?, ?, 0)', [productId, url]);
    savedUrls.push(url);
  }

  const [allImgs] = await pool.query('SELECT url FROM product_images WHERE product_id = ? ORDER BY is_main DESC, id ASC', [productId]);
  return c.json({ uploaded: savedUrls, images: allImgs.map((i) => i.url) }, 201);
});

app.get('/api/invoices', async (c) => {
  const typeFilter = String(c.req.query('type') || '').trim();
  const q = String(c.req.query('q') || '').trim().toLowerCase();

  let sql = 'SELECT * FROM invoices WHERE 1=1';
  const params = [];

  if (typeFilter === 'incoming' || typeFilter === 'outgoing') {
    sql += ' AND type = ?';
    params.push(typeFilter);
  }
  if (q) {
    sql += ' AND (LOWER(id) LIKE ? OR LOWER(counterparty) LIKE ?)';
    const like = `%${q}%`;
    params.push(like, like);
  }
  sql += ' ORDER BY created_at DESC';

  const [invoices] = await pool.query(sql, params);
  if (!invoices.length) return c.json([]);

  const ids = invoices.map((i) => i.id);
  const [items] = await pool.query(
    `SELECT ii.*, p.name AS product_name, p.sku, p.barcode
     FROM invoice_items ii
     JOIN products p ON p.id = ii.product_id
     WHERE ii.invoice_id IN (${ids.map(() => '?').join(',')})`,
    ids
  );

  const itemsMap = new Map();
  for (const it of items) {
    if (!itemsMap.has(it.invoice_id)) itemsMap.set(it.invoice_id, []);
    itemsMap.get(it.invoice_id).push({
      productId: it.product_id,
      productName: it.product_name,
      sku: it.sku,
      barcode: it.barcode,
      qty: it.qty,
      price: Number(it.price),
    });
  }

  return c.json(
    invoices.map((inv) => ({
      ...inv,
      total: Number(inv.total),
      items: itemsMap.get(inv.id) || [],
    }))
  );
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

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    let total = 0;
    const prepared = [];

    for (const raw of items) {
      const productId = Number(raw.productId);
      const qty = Number(raw.qty);
      if (!productId || !Number.isInteger(qty) || qty <= 0) {
        throw new Error('Invalid productId or qty');
      }

      const [prods] = await conn.query('SELECT id, name, price, stock FROM products WHERE id = ? FOR UPDATE', [productId]);
      const prod = prods[0];
      if (!prod) throw new Error(`Product ${productId} not found`);

      if (type === 'outgoing' && prod.stock < qty) {
        throw new Error(`Insufficient stock for ${prod.name}`);
      }

      const nextStock = type === 'incoming' ? prod.stock + qty : prod.stock - qty;
      await conn.query('UPDATE products SET stock = ? WHERE id = ?', [nextStock, productId]);

      const unitPrice = type === 'incoming' && raw.price !== undefined ? Number(raw.price) : Number(prod.price);
      total += unitPrice * qty;
      prepared.push({ productId, qty, price: unitPrice });
    }

    const invoiceId = `INV-${Date.now().toString().slice(-6)}`;
    const status = type === 'incoming' ? 'completed' : 'new';

    await conn.query(
      'INSERT INTO invoices (id, type, status, counterparty, user_id, total) VALUES (?, ?, ?, ?, ?, ?)',
      [invoiceId, type, status, counterparty, user ? user.id : null, total]
    );

    for (const p of prepared) {
      await conn.query(
        'INSERT INTO invoice_items (invoice_id, product_id, qty, price) VALUES (?, ?, ?, ?)',
        [invoiceId, p.productId, p.qty, p.price]
      );
    }

    await conn.commit();
    return c.json({ id: invoiceId, type, status, counterparty, total, items: prepared }, 201);
  } catch (err) {
    await conn.rollback();
    return c.json({ error: err.message || 'Failed to create invoice' }, 400);
  } finally {
    conn.release();
  }
});

app.patch('/api/invoices/:id/status', requireAuth, requireRole('storekeeper', 'admin'), async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const status = String(body.status || '');
  const allowed = ['new', 'processing', 'shipped', 'completed', 'cancelled'];
  if (!allowed.includes(status)) return c.json({ error: 'Invalid status' }, 400);

  await pool.query('UPDATE invoices SET status = ? WHERE id = ?', [status, id]);
  return c.json({ id, status });
});

app.get('/api/admin/system', requireAuth, requireRole('admin'), async (c) => {
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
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
  dbConfig = {
    host: body.host ? String(body.host) : dbConfig.host,
    port: body.port ? Number(body.port) : dbConfig.port,
    user: body.user ? String(body.user) : dbConfig.user,
    password: body.password !== undefined ? String(body.password) : dbConfig.password,
    database: body.database ? String(body.database) : dbConfig.database,
  };
  await rebuildPool();
  await initDatabase();
  return c.json({ message: 'Database pool updated', dbConfig: { ...dbConfig, password: '***' } });
});

app.get('/api/admin/users', requireAuth, requireRole('admin'), async (c) => {
  const [rows] = await pool.query('SELECT id, name, email, role, company_name, active, created_at FROM users ORDER BY id ASC');
  return c.json(rows);
});

app.get('/api/messages', requireAuth, async (c) => {
  const [rows] = await pool.query('SELECT * FROM system_messages ORDER BY id DESC LIMIT 50');
  return c.json(rows);
});

app.post('/api/messages', requireAuth, requireRole('admin'), async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const text = String(body.text || '').trim();
  const toRole = ['admin', 'storekeeper', 'partner'].includes(body.toRole) ? body.toRole : 'storekeeper';
  if (!text) return c.json({ error: 'Message text is required' }, 400);

  const [res] = await pool.query(
    'INSERT INTO system_messages (from_name, to_role, text) VALUES (?, ?, ?)',
    [user.name, toRole, text]
  );
  return c.json({ id: res.insertId, from_name: user.name, to_role: toRole, text }, 201);
});

app.post('/api/admin/backups', requireAuth, requireRole('admin'), async (c) => {
  const [products] = await pool.query('SELECT * FROM products');
  const [images] = await pool.query('SELECT * FROM product_images');
  const [invoices] = await pool.query('SELECT * FROM invoices');
  const [items] = await pool.query('SELECT * FROM invoice_items');

  const fileName = `backup-${Date.now()}.json`;
  const fullPath = path.join(BACKUP_DIR, fileName);
  fs.writeFileSync(fullPath, JSON.stringify({ createdAt: new Date().toISOString(), products, images, invoices, items }, null, 2));
  return c.json({ fileName, createdAt: new Date().toISOString() }, 201);
});

app.get('/api/admin/backups', requireAuth, requireRole('admin'), async (c) => {
  const files = fs.readdirSync(BACKUP_DIR).filter((f) => f.endsWith('.json')).sort().reverse();
  return c.json(files.map((fileName) => ({ fileName })));
});

app.get('/api/admin/backups/:fileName', requireAuth, requireRole('admin'), async (c) => {
  const safeName = path.basename(c.req.param('fileName') || '');
  const fullPath = path.join(BACKUP_DIR, safeName);
  if (!safeName.endsWith('.json') || !fs.existsSync(fullPath)) {
    return c.json({ error: 'Backup file not found' }, 404);
  }
  const content = fs.readFileSync(fullPath, 'utf8');
  return new Response(content, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="${safeName}"`,
    },
  });
});

initDatabase()
  .then(() => {
    serve({ fetch: app.fetch, port: PORT }, () => {
      console.log(`Leo Shop Hono API running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Database init error:', err.message);
    process.exit(1);
  });