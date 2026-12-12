require('dotenv').config();
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { disconnect } = require('./src/infrastructure/prisma');
const { listProductSkus, applyCatalogImport } = require('./src/infrastructure/repositories/catalog');

const CATALOG_DIR = process.env.CATALOG_DIR || path.join(__dirname, '..', 'products');
const CSV_FILE = path.join(CATALOG_DIR, 'products.csv');
const IMAGES_DIR = path.join(__dirname, 'uploads', 'catalog');
const PUBLIC_URL = process.env.PUBLIC_API_URL || `http://localhost:${process.env.PORT || 4000}`;
const IN_STOCK_QTY = 25;
const CATALOG_SIZE = 100;
const CATEGORY_PREFIX = 'cat-';
const DEMO_SKUS = ['2052523', 'BL19T6', '34452445'];
const DEMO_CATEGORY_IDS = ['blackout', 'appliances', 'new-year', 'garden', 'kitchen', 'toys'];

function parseCsv(text) {
  const records = [];
  let record = [];
  let field = '';
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') field += char;
      else if (text[i + 1] === '"') field += text[++i];
      else quoted = false;
    } else if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      record.push(field);
      field = '';
    } else if (char === '\n') {
      record.push(field);
      records.push(record);
      record = [];
      field = '';
    } else if (char !== '\r') {
      field += char;
    }
  }
  if (field || record.length) records.push([...record, field]);

  const [header, ...rows] = records;
  return rows.map((row) => Object.fromEntries(header.map((name, i) => [name, (row[i] || '').trim()])));
}

function toCategory(productType) {
  const name = (productType.split('>')[0].trim() || 'Інше').slice(0, 120);
  const id = `${CATEGORY_PREFIX}${crypto.createHash('sha1').update(name).digest('hex').slice(0, 12)}`;
  return { id, name };
}

function localImage(row) {
  const fileName = path.basename(row.local_image || '');
  const source = path.join(CATALOG_DIR, 'images', fileName);
  return fileName && fs.existsSync(source) ? { fileName, source } : null;
}

// Color and size variants share item_group_id; some other repeats share only a title or a photo
function duplicateKeys(row) {
  const image = localImage(row);
  const title = row.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return [
    `title:${title}`,
    row.item_group_id && `group:${row.item_group_id}`,
    image && `photo:${crypto.createHash('md5').update(fs.readFileSync(image.source)).digest('hex')}`,
  ].filter(Boolean);
}

function selectProducts(rows) {
  const preferred = [...rows].sort(
    (a, b) =>
      (b.availability === 'in stock') - (a.availability === 'in stock') ||
      a.id.includes('/') - b.id.includes('/'),
  );

  const seen = new Set();
  const byCategory = new Map();
  for (const row of preferred) {
    const keys = duplicateKeys(row);
    const isDuplicate = keys.some((key) => seen.has(key));
    keys.forEach((key) => seen.add(key));
    if (isDuplicate) continue;

    const { id } = toCategory(row.product_type);
    if (!byCategory.has(id)) byCategory.set(id, []);
    byCategory.get(id).push(row);
  }

  const queues = [...byCategory.values()];
  const selected = [];
  while (selected.length < CATALOG_SIZE && queues.some((queue) => queue.length)) {
    for (const queue of queues) {
      if (queue.length && selected.length < CATALOG_SIZE) selected.push(queue.shift());
    }
  }
  return selected;
}

function storeImage(row) {
  const image = localImage(row);
  if (!image) return row.image_link;
  const { fileName, source } = image;

  const target = path.join(IMAGES_DIR, fileName);
  if (!fs.existsSync(target)) fs.copyFileSync(source, target);
  return `${PUBLIC_URL}/uploads/catalog/${encodeURIComponent(fileName)}`;
}

function toPrices(row) {
  const regular = Number.parseFloat(row.price);
  const sale = Number.parseFloat(row.sale_price);
  const price = Number.isFinite(sale) ? sale : regular;
  return { price, oldPrice: regular > price ? regular : null };
}

function toEntry(row) {
  const category = toCategory(row.product_type);
  const { price, oldPrice } = toPrices(row);
  const extraUrls = row.additional_image_links
    .split(';')
    .map((url) => url.trim())
    .filter(Boolean);

  return {
    category,
    product: {
      sku: row.id,
      barcode: row.id,
      name: row.title.slice(0, 255),
      categoryId: category.id,
      price,
      oldPrice,
      stock: row.availability === 'in stock' ? IN_STOCK_QTY : 0,
    },
    imageUrls: [storeImage(row), ...extraUrls].filter((url) => url && url.length <= 500),
  };
}

async function run() {
  if (!fs.existsSync(CSV_FILE)) {
    console.log(`Catalog import skipped: ${CSV_FILE} not found`);
    return;
  }

  const rows = parseCsv(fs.readFileSync(CSV_FILE, 'utf8').replace(/^﻿/, '')).filter(
    (row) => row.id && row.title && Number.isFinite(toPrices(row).price),
  );
  const selected = selectProducts(rows);
  const selectedSkus = new Set(selected.map((row) => row.id));
  const obsoleteSkus = rows.map((row) => row.id).filter((sku) => !selectedSkus.has(sku));
  fs.mkdirSync(IMAGES_DIR, { recursive: true });

  try {
    const knownSkus = new Set((await listProductSkus()).map((sku) => sku.toLowerCase()));
    const missing = selected.filter((row) => !knownSkus.has(row.id.toLowerCase()));

    await applyCatalogImport({
      entries: missing.map(toEntry),
      obsoleteSkus: [...DEMO_SKUS, ...obsoleteSkus],
      removableCategoryIds: DEMO_CATEGORY_IDS,
      generatedCategoryPrefix: CATEGORY_PREFIX,
    });
    console.log(`Catalog import: ${missing.length} added, ${selected.length - missing.length} already present`);
  } finally {
    await disconnect();
  }
}

run().catch((err) => {
  console.error('Catalog import failed:', err.message);
  process.exit(1);
});
