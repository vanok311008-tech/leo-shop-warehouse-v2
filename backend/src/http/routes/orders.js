import { Hono } from 'hono';
import { isGuestOrder, toTrackedOrder } from '../../application/orderTracking.js';

const TRACKING_LIMIT = { limit: 30, windowMs: 60000 };

export function orderRoutes({ repos, rateLimit }) {
  return new Hono().get('/orders/:id', rateLimit(TRACKING_LIMIT), async (c) => {
    const invoice = await repos.invoices.findInvoiceById(c.req.param('id').trim());
    if (!invoice || !isGuestOrder(invoice)) return c.json({ error: 'Замовлення не знайдено' }, 404);
    return c.json(toTrackedOrder(invoice));
  });
}
