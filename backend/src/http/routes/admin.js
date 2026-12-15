import os from 'node:os';
import { Hono } from 'hono';
import { parsePartnerDiscounts } from '../../application/partnerPricing.js';

export function adminRoutes({ auth, repos }) {
  const { settings, categories, users, health } = repos;
  const adminOnly = [auth.requireAuth, auth.requireRole('admin')];
  const router = new Hono();

  router.get('/config', async (c) => {
    const { lowStockThreshold } = await settings.getSettings();
    return c.json({ lowStockThreshold });
  });

  router.get('/admin/system', ...adminOnly, async (c) => {
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    return c.json({
      platform: os.platform(),
      nodeVersion: process.version,
      uptimeSeconds: Math.floor(process.uptime()),
      loadAvg: os.loadavg(),
      memoryUsedMB: Math.round((totalMem - freeMem) / 1024 / 1024),
      memoryTotalMB: Math.round(totalMem / 1024 / 1024),
      lowStockThreshold: (await settings.getSettings()).lowStockThreshold,
      dbConfig: health.describeDatabase(),
    });
  });

  router.get('/admin/warehouse-config', ...adminOnly, async (c) => c.json(await settings.getSettings()));

  router.patch('/admin/warehouse-config', ...adminOnly, async (c) => {
    const body = (await c.req.json().catch(() => null)) || {};
    const patch = {};

    if (body.lowStockThreshold !== undefined) {
      const threshold = Number(body.lowStockThreshold);
      if (!Number.isInteger(threshold) || threshold < 0) {
        return c.json({ error: "Поріг залишків має бути невід'ємним цілим числом" }, 400);
      }
      patch.lowStockThreshold = threshold;
    }

    if (body.partnerDiscounts !== undefined) {
      const { data, error } = parsePartnerDiscounts(body.partnerDiscounts);
      if (error) return c.json({ error }, 400);

      const known = new Set((await categories.listCategories()).map((category) => category.id));
      if (!Object.keys(data).every((id) => known.has(id))) {
        return c.json({ error: 'Категорію не знайдено' }, 400);
      }
      patch.partnerDiscounts = data;
    }

    if (!Object.keys(patch).length) return c.json({ error: 'Немає змін для збереження' }, 400);
    return c.json(await settings.updateSettings(patch));
  });

  router.get('/admin/users', ...adminOnly, async (c) => c.json(await users.listUsers()));

  return router;
}
