import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { serveStatic } from '@hono/node-server/serve-static';
import { createAuth } from './auth.js';
import { authRoutes } from './routes/auth.js';
import { catalogRoutes } from './routes/catalog.js';
import { invoiceRoutes } from './routes/invoices.js';
import { orderRoutes } from './routes/orders.js';
import { messageRoutes } from './routes/messages.js';
import { adminRoutes } from './routes/admin.js';
import { backupRoutes } from './routes/backups.js';

export function createApp({ jwtSecret, settings }) {
  const app = new Hono();
  const context = { auth: createAuth(jwtSecret), settings };

  app.use('*', cors());
  app.use('/uploads/*', async (c, next) => {
    if (!/\.(jpe?g|png|webp|gif)$/i.test(c.req.path)) return c.notFound();
    c.header('X-Content-Type-Options', 'nosniff');
    await next();
  });
  app.use('/uploads/*', serveStatic({ root: './uploads', rewriteRequestPath: (p) => p.replace(/^\/uploads/, '') }));

  for (const routes of [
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
