import 'dotenv/config';
import path from 'node:path';
import { serve } from '@hono/node-server';
import { createApp } from './src/http/app.js';
import { seedDatabase } from './src/infrastructure/seed.js';
import * as settingsRepository from './src/infrastructure/repositories/settings.js';
import { importLegacySettings } from './src/infrastructure/storage/importLegacySettings.js';

const PORT = Number(process.env.PORT || 4000);
const JWT_SECRET = process.env.JWT_SECRET;
const LEGACY_CONFIG_FILE = process.env.CONFIG_FILE || path.join(import.meta.dirname, 'warehouse-config.json');

if (!JWT_SECRET) {
  console.error('JWT_SECRET is not set');
  process.exit(1);
}

const app = createApp({ jwtSecret: JWT_SECRET, settings: settingsRepository });

seedDatabase()
  .then(() => importLegacySettings(LEGACY_CONFIG_FILE))
  .then(() => {
    serve({ fetch: app.fetch, port: PORT }, () => {
      console.log(`Leo Shop Hono API running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Database init error:', err.message);
    process.exit(1);
  });
