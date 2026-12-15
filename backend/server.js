import 'dotenv/config';
import { serve } from '@hono/node-server';
import { createApp } from './src/http/app.js';
import { seedDatabase } from './src/infrastructure/seed.js';
import * as backups from './src/infrastructure/repositories/backups.js';
import * as categories from './src/infrastructure/repositories/categories.js';
import * as health from './src/infrastructure/repositories/health.js';
import * as invoices from './src/infrastructure/repositories/invoices.js';
import * as messages from './src/infrastructure/repositories/messages.js';
import * as products from './src/infrastructure/repositories/products.js';
import * as settings from './src/infrastructure/repositories/settings.js';
import * as users from './src/infrastructure/repositories/users.js';
import {
  listBackupFiles,
  readBackupFile,
  restoreUploadFiles,
  writeBackupFile,
} from './src/infrastructure/storage/backupFiles.js';
import { readUpload, saveUpload } from './src/infrastructure/storage/uploadFiles.js';

const PORT = Number(process.env.PORT || 4000);
const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  console.error('JWT_SECRET is not set');
  process.exit(1);
}

const app = createApp({
  jwtSecret: JWT_SECRET,
  frontendOrigin: process.env.FRONTEND_ORIGIN,
  repos: { backups, categories, health, invoices, messages, products, settings, users },
  files: {
    saveUpload,
    readUpload,
    backups: { list: listBackupFiles, write: writeBackupFile, read: readBackupFile, restoreUploads: restoreUploadFiles },
  },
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
