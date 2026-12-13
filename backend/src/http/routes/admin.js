import os from 'node:os';
import { Hono } from 'hono';
import { parsePartnerDiscounts } from '../../application/partnerPricing.js';
import { getDbConfig, reconnect } from '../../infrastructure/prisma.js';
import { seedDatabase } from '../../infrastructure/seed.js';
import { listCategories } from '../../infrastructure/repositories/categories.js';
import { listUsers } from '../../infrastructure/repositories/users.js';

export function adminRoutes({ auth, settings }) {
  const adminOnly = [auth.requireAuth, auth.requireRole('admin')];
  const router = new Hono();

  router.get('/config', async (c) => {
    const { lowStockThreshold } = await settings.getSettings();
    return c.json({ lowStockThreshold });
  });

  router.get('/admin/system', ...adminOnly, async (c) => {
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
      lowStockThreshold: (await settings.getSettings()).lowStockThreshold,
      dbConfig: { ...dbConfig, password: dbConfig.password ? '***' : '(empty)' },
    });
  });

  router.get('/admin/warehouse-config', ...adminOnly, async (c) => c.json(await settings.getSettings()));

  router.patch('/admin/warehouse-config', ...adminOnly, async (c) => {
    const body = (await c.req.json().catch(() => null)) || {};
    const patch = {};

    if (body.lowStockThreshold !== undefined) {
      const threshold = Number(body.lowStockThreshold);
      if (!Number.isInteger(threshold) || threshold < 0) {
        return c.json({ error: 'lowStockThreshold must be a non-negative integer' }, 400);
      }
      patch.lowStockThreshold = threshold;
    }

    if (body.partnerDiscounts !== undefined) {
      const { data, error } = parsePartnerDiscounts(body.partnerDiscounts);
      if (error) return c.json({ error }, 400);

      const known = new Set((await listCategories()).map((category) => category.id));
      if (!Object.keys(data).every((id) => known.has(id))) {
        return c.json({ error: 'Category not found' }, 400);
      }
      patch.partnerDiscounts = data;
    }

    if (!Object.keys(patch).length) return c.json({ error: 'Nothing to update' }, 400);
    return c.json(await settings.updateSettings(patch));
  });

  router.patch('/admin/db-config', ...adminOnly, async (c) => {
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

  router.get('/admin/users', ...adminOnly, async (c) => c.json(await listUsers()));

  return router;
}
