import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { createAuth } from './auth.js';
import { createRateLimit } from './rateLimit.js';
import { authRoutes } from './routes/auth.js';
import { catalogRoutes } from './routes/catalog.js';
import { invoiceRoutes } from './routes/invoices.js';
import { orderRoutes } from './routes/orders.js';
import { messageRoutes } from './routes/messages.js';
import { adminRoutes } from './routes/admin.js';
import { backupRoutes } from './routes/backups.js';
import { healthRoutes } from './routes/health.js';
import { uploadRoutes } from './routes/uploads.js';

export function createApp({ jwtSecret, frontendOrigin, repos, files, now }) {
  const app = new Hono();
  const context = { auth: createAuth(jwtSecret), repos, files, rateLimit: createRateLimit({ now }) };

  app.use('*', cors({ origin: frontendOrigin || '*' }));
  app.route('/', uploadRoutes(context));

  for (const routes of [
    healthRoutes,
    authRoutes,
    catalogRoutes,
    invoiceRoutes,
    orderRoutes,
    messageRoutes,
    adminRoutes,
    backupRoutes,
  ]) {
    app.route('/api', routes(context));
  }

  return app;
}
