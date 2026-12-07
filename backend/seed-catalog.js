const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config();

const UPLOAD_DIR = path.resolve('uploads');
const DESKTOP_PHOTOS = path.join(process.env.USERPROFILE || '', 'Desktop', 'leo-photos');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

function norm(s) {
  return s.toLowerCase().replace(/\s+/g, ' ').trim();
}

function getFolderFiles(subFolder) {
  const dir = path.join(DESKTOP_PHOTOS, subFolder);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => /\.(webp|png|jpg|jpeg)$/i.test(f))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

function matchByPrefixes(files, prefixes, excludeSubstr = null) {
  const prefList = Array.isArray(prefixes) ? prefixes : [prefixes];
  return files
    .filter((f) => {
      const base = norm(path.parse(f).name);
      if (excludeSubstr && base.includes(excludeSubstr)) return false;
      return prefList.some(
        (p) =>
          base === p ||
          base.startsWith(p + ' ') ||
          base.startsWith(p + '-') ||
          base.startsWith(p + '_')
      );
    })
    .slice(0, 4);
}

function copyImagesForSku(subFolder, sku, matchedFiles) {
  const urls = [];
  const safeSlug = sku.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  matchedFiles.forEach((fname, idx) => {
    const ext = path.extname(fname).toLowerCase() || '.webp';
    const targetName = `${subFolder}-${safeSlug}-${idx + 1}${ext}`;
    fs.copyFileSync(path.join(DESKTOP_PHOTOS, subFolder, fname), path.join(UPLOAD_DIR, targetName));
    urls.push(`http://localhost:4000/uploads/${targetName}`);
  });

  return urls;
}

function pickCol(colSet, candidates) {
  return candidates.find((c) => colSet.has(c)) || null;
}

async function syncProductImages(conn, productId, urls) {
  const [imgTables] = await conn.execute(
    "SELECT TABLE_NAME FROM information_schema.tables WHERE TABLE_SCHEMA = DATABASE() AND LOWER(TABLE_NAME) IN ('productimage', 'product_images', 'productimages')"
  );
  if (!imgTables.length) return;

  const imgTable = imgTables[0].TABLE_NAME;
  const [imgColsRows] = await conn.execute(`SHOW COLUMNS FROM \`${imgTable}\``);
  const imgCols = new Set(imgColsRows.map((r) => r.Field));

  const pidCol = pickCol(imgCols, ['productId', 'product_id']);
  const urlCol = pickCol(imgCols, ['url', 'path', 'src', 'image']);
  const orderCol = pickCol(imgCols, ['sortOrder', 'sort_order', 'order', 'position', 'index']);

  if (!pidCol || !urlCol) return;

  await conn.execute(`DELETE FROM \`${imgTable}\` WHERE \`${pidCol}\` = ?`, [productId]);

  for (let i = 0; i < urls.length; i++) {
    const cols = [pidCol, urlCol];
    const vals = [productId, urls[i]];
    if (orderCol) {
      cols.push(orderCol);
      vals.push(i);
    }
    const placeholders = cols.map(() => '?').join(', ');
    await conn.execute(
      `INSERT INTO \`${imgTable}\` (${cols.map((c) => `\`${c}\``).join(', ')}) VALUES (${placeholders})`,
      vals
    );
  }
}

async function deleteUnwantedProducts(conn, allowedSkus) {
  const placeholders = allowedSkus.map(() => '?').join(', ');
  const [extraRows] = await conn.execute(
    `SELECT id, sku, name FROM products WHERE sku NOT IN (${placeholders})`,
    allowedSkus
  );
  if (!extraRows.length) return;

  const ids = extraRows.map((r) => r.id);
  const idPlaceholders = ids.map(() => '?').join(', ');

  // Видаляємо пов'язані позиції накладних, якщо вони є, щоб уникнути помилки зовнішнього ключа
  const [invItemTables] = await conn.execute(
    "SELECT TABLE_NAME FROM information_schema.tables WHERE TABLE_SCHEMA = DATABASE() AND LOWER(TABLE_NAME) IN ('invoiceitem', 'invoice_items', 'invoiceitems')"
  );
  for (const t of invItemTables) {
    const [cols] = await conn.execute(`SHOW COLUMNS FROM \`${t.TABLE_NAME}\``);
    const pidCol = pickCol(new Set(cols.map((c) => c.Field)), ['productId', 'product_id']);
    if (pidCol) {
      await conn.execute(`DELETE FROM \`${t.TABLE_NAME}\` WHERE \`${pidCol}\` IN (${idPlaceholders})`, ids);
    }
  }

  // Видаляємо пов'язані фото, якщо не спрацював CASCADE
  const [imgTables] = await conn.execute(
    "SELECT TABLE_NAME FROM information_schema.tables WHERE TABLE_SCHEMA = DATABASE() AND LOWER(TABLE_NAME) IN ('productimage', 'product_images', 'productimages')"
  );
  for (const t of imgTables) {
    const [cols] = await conn.execute(`SHOW COLUMNS FROM \`${t.TABLE_NAME}\``);
    const pidCol = pickCol(new Set(cols.map((c) => c.Field)), ['productId', 'product_id']);
    if (pidCol) {
      await conn.execute(`DELETE FROM \`${t.TABLE_NAME}\` WHERE \`${pidCol}\` IN (${idPlaceholders})`, ids);
    }
  }

  await conn.execute(`DELETE FROM products WHERE id IN (${idPlaceholders})`, ids);
  for (const r of extraRows) {
    console.log(`[DEL] Видалено зайвий товар: ${r.sku} (${r.name})`);
  }
}

async function run() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'leo_warehouse',
  });

  const [prodColsRows] = await conn.execute('SHOW COLUMNS FROM products');
  const prodCols = new Set(prodColsRows.map((r) => r.Field));

  const colCat = pickCol(prodCols, ['categoryId', 'category_id']);
  const colOldPrice = pickCol(prodCols, ['oldPrice', 'old_price']);
  const colBadge = pickCol(prodCols, ['badge', 'label', 'tag']);
  const colBarcode = pickCol(prodCols, ['barcode', 'ean']);

  const categories = [
    ['lighting', 'Освітлення та студійне світло'],
    ['toys', 'Дитячі товари та іграшки'],
    ['kitchen', 'Техніка та посуд для кухні'],
    ['office', 'Офіс та зберігання'],
    ['beauty', 'Краса та догляд'],
    ['accessories', 'Аксесуари та гаджети'],
    ['auto', 'Автотовари та інвертори'],
  ];

  for (const [id, name] of categories) {
    await conn.execute(
      'INSERT INTO categories (id, name) VALUES (?, ?) ON DUPLICATE KEY UPDATE name = VALUES(name)',
      [id, name]
    );
  }

  const hityFiles = getFolderFiles('hity');
  const rozprodazhFiles = getFolderFiles('rozprodazh');
  const novynkyFiles = getFolderFiles('novynky');

  const catalogItems = [
    // ХІТИ ПРОДАЖУ (badge: 'hit')
    {
      sku: '2052957',
      barcode: '4820002052957',
      name: 'Професійна світлодіодна лампа LED PL-26 Professional',
      categoryId: 'lighting',
      badge: 'hit',
      price: 336,
      oldPrice: 432,
      stock: 25,
      images: copyImagesForSku('hity', '2052957', matchByPrefixes(hityFiles, ['lamp', 'ledlampa'])),
    },
    {
      sku: '252XKG-003Z/1',
      barcode: '4820002520031',
      name: 'Дитячий самокат Activepower XKG-003Z блакитний',
      categoryId: 'toys',
      badge: 'hit',
      price: 912,
      oldPrice: 1008,
      stock: 18,
      images: copyImagesForSku('hity', '252XKG-003Z/1', matchByPrefixes(hityFiles, 'samokat')),
    },
    {
      sku: '2019193',
      barcode: '4820002019193',
      name: 'Електричний самовар R-7118W з фарфоровим заварником',
      categoryId: 'kitchen',
      badge: 'hit',
      price: 2304,
      oldPrice: 2400,
      stock: 12,
      images: copyImagesForSku('hity', '2019193', matchByPrefixes(hityFiles, 'samovar', '711')),
    },
    {
      sku: 'op9841',
      barcode: '4820000098410',
      name: 'Електричний самовар R 7118B 3.5L+0.6L',
      categoryId: 'kitchen',
      badge: 'hit',
      price: 2160,
      oldPrice: 2256,
      stock: 15,
      images: copyImagesForSku('hity', 'op9841', matchByPrefixes(hityFiles, 'samovar 711')),
    },
    {
      sku: 'A4',
      barcode: '4820000000044',
      name: 'Органайзер для документів формату А4 чорний',
      categoryId: 'office',
      badge: 'hit',
      price: 264,
      oldPrice: 360,
      stock: 40,
      images: copyImagesForSku('hity', 'A4', matchByPrefixes(hityFiles, 'organaizer')),
    },

    // РОЗПРОДАЖ (badge: 'sale')
    {
      sku: 'pr29332',
      barcode: '4820000029332',
      name: 'Плойка хвиля для волосся GM-2933 п’ять хвиль діаметр 17 мм',
      categoryId: 'beauty',
      badge: 'sale',
      price: 518,
      oldPrice: 614,
      stock: 20,
      images: copyImagesForSku('rozprodazh', 'pr29332', matchByPrefixes(rozprodazhFiles, 'ployka')),
    },
    {
      sku: 'pr3236914',
      barcode: '4820003236914',
      name: 'Гнучкий тримач для телефону із присосками Cute Worm Lazy',
      categoryId: 'accessories',
      badge: 'sale',
      price: 192,
      oldPrice: 288,
      stock: 35,
      images: copyImagesForSku('rozprodazh', 'pr3236914', matchByPrefixes(rozprodazhFiles, 'trimach')),
    },
    {
      sku: 'pr65638441/1',
      barcode: '4820006563844',
      name: 'Музична диско-куля з Bluetooth, USB, світломузикою, динаміками',
      categoryId: 'accessories',
      badge: 'sale',
      price: 384,
      oldPrice: 480,
      stock: 16,
      images: copyImagesForSku('rozprodazh', 'pr65638441/1', matchByPrefixes(rozprodazhFiles, 'disko')),
    },
    {
      sku: 'pr65638395',
      barcode: '4820006563839',
      name: "Футбольний м'яч для дому з підсвічуванням HoverBall",
      categoryId: 'toys',
      badge: 'sale',
      price: 264,
      oldPrice: 360,
      stock: 28,
      images: copyImagesForSku('rozprodazh', 'pr65638395', matchByPrefixes(rozprodazhFiles, 'hoverball')),
    },
    {
      sku: 'op963258',
      barcode: '4820000963258',
      name: 'Смарт-штатив для блогерів із датчиком руху Apai Genie Auto',
      categoryId: 'accessories',
      badge: 'sale',
      price: 455,
      oldPrice: 551,
      stock: 14,
      images: copyImagesForSku('rozprodazh', 'op963258', matchByPrefixes(rozprodazhFiles, 'shtatyv')),
    },

    // НОВИНКИ (badge: 'new')
    {
      sku: '201NF006183',
      barcode: '4820002016183',
      name: 'Автомобільний перетворювач напруги інвертор 4000W 12V',
      categoryId: 'auto',
      badge: 'new',
      price: 3936,
      oldPrice: 4032,
      stock: 9,
      images: copyImagesForSku('novynky', '201NF006183', matchByPrefixes(novynkyFiles, 'invertor')),
    },
    {
      sku: 'BN-695',
      barcode: '4820000000695',
      name: 'Форма для випікання BN-695 / Кругла силіконова форма',
      categoryId: 'kitchen',
      badge: 'new',
      price: 154,
      oldPrice: 250,
      stock: 45,
      images: copyImagesForSku('novynky', 'BN-695', matchByPrefixes(novynkyFiles, 'forma')),
    },
    {
      sku: 'G11324',
      barcode: '4820000011324',
      name: 'Акумуляторна настільна LED-лампа XYC-T301',
      categoryId: 'lighting',
      badge: 'new',
      price: 264,
      oldPrice: 360,
      stock: 22,
      images: copyImagesForSku('novynky', 'G11324', matchByPrefixes(novynkyFiles, ['ledlampa', 'lampa'])),
    },
    {
      sku: '540091',
      barcode: '4820000540091',
      name: 'Складаний друшляк Benson BN-091 силіконовий',
      categoryId: 'kitchen',
      badge: 'new',
      price: 298,
      oldPrice: 394,
      stock: 30,
      images: copyImagesForSku('novynky', '540091', matchByPrefixes(novynkyFiles, ['drushlak', 'drushlyak'])),
    },
    {
      sku: '2017412',
      barcode: '4820002017412',
      name: 'Аерофритюрниця з таймером 4л / Аерогриль Air Fryer-2294 1000 Вт',
      categoryId: 'kitchen',
      badge: 'new',
      price: 1224,
      oldPrice: 1320,
      stock: 11,
      images: copyImagesForSku('novynky', '2017412', matchByPrefixes(novynkyFiles, ['friture', 'frytyurnytsya'])),
    },
  ];

  await deleteUnwantedProducts(conn, catalogItems.map((i) => i.sku));

  for (const item of catalogItems) {
    const fieldMap = {
      sku: item.sku,
      name: item.name,
      price: item.price,
      stock: item.stock,
    };
    if (colBarcode) fieldMap[colBarcode] = item.barcode;
    if (colCat) fieldMap[colCat] = item.categoryId;
    if (colBadge) fieldMap[colBadge] = item.badge;
    if (colOldPrice) fieldMap[colOldPrice] = item.oldPrice;

    let productId;
    const [rows] = await conn.execute('SELECT id FROM products WHERE sku = ?', [item.sku]);
    if (rows.length > 0) {
      productId = rows[0].id;
      const keys = Object.keys(fieldMap).filter((k) => k !== 'sku');
      const setClause = keys.map((k) => `${k} = ?`).join(', ');
      const vals = keys.map((k) => fieldMap[k]);
      vals.push(item.sku);
      await conn.execute(`UPDATE products SET ${setClause} WHERE sku = ?`, vals);
    } else {
      const keys = Object.keys(fieldMap);
      const placeholders = keys.map(() => '?').join(', ');
      const vals = keys.map((k) => fieldMap[k]);
      const [ins] = await conn.execute(
        `INSERT INTO products (${keys.join(', ')}) VALUES (${placeholders})`,
        vals
      );
      productId = ins.insertId;
    }

    await syncProductImages(conn, productId, item.images);

    console.log(`[OK] ${item.badge.toUpperCase()} | ${item.sku} | ${item.name} -> фото: ${item.images.length}`);
  }

  await conn.end();
}

run().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});