import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { disconnect } from './src/infrastructure/prisma.js';
import { countProducts, applyCatalogImport } from './src/infrastructure/repositories/catalog.js';
import { createCatalogFiles } from './src/infrastructure/storage/catalogFiles.js';
import { UPLOAD_DIR } from './src/infrastructure/storage/paths.js';
import { CATEGORY_PREFIX, DEMO_CATEGORY_IDS } from './src/application/catalogImport/config.js';
import { parseCatalogRows } from './src/application/catalogImport/csv.js';
import { toEntry } from './src/application/catalogImport/mapping.js';
import { selectProducts } from './src/application/catalogImport/selection.js';

const CATALOG_DIR = process.env.CATALOG_DIR || path.join(import.meta.dirname, '..', 'products');
const CSV_FILE = path.join(CATALOG_DIR, 'products.csv');
const IMAGES_DIR = path.join(UPLOAD_DIR, 'catalog');

async function run() {
  if (!fs.existsSync(CSV_FILE)) {
    console.log(`Catalog import skipped: ${CSV_FILE} not found`);
    return;
  }

  try {
    if ((await countProducts()) > 0) {
      console.log('Catalog import skipped: products already exist');
      return;
    }

    const files = createCatalogFiles({ catalogDir: CATALOG_DIR, imagesDir: IMAGES_DIR });
    const rows = parseCatalogRows(fs.readFileSync(CSV_FILE, 'utf8'));
    const selected = selectProducts(rows, { photoHash: files.photoHash });

    await applyCatalogImport({
      entries: selected.map((row) => toEntry(row, files.storedImageUrl(row))),
      removableCategoryIds: DEMO_CATEGORY_IDS,
      generatedCategoryPrefix: CATEGORY_PREFIX,
    });
    console.log(`Catalog import: ${selected.length} products added`);
  } finally {
    await disconnect();
  }
}

run().catch((err) => {
  console.error('Catalog import failed:', err.message);
  process.exit(1);
});
