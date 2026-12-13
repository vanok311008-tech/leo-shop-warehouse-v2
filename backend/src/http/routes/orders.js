import { Hono } from 'hono';
import { isGuestOrder, toTrackedOrder } from '../../application/orderTracking.js';
import { findInvoiceById } from '../../infrastructure/repositories/invoices.js';

export function orderRoutes() {
  return new Hono().get('/orders/:id', async (c) => {
    const invoice = await findInvoiceById(c.req.param('id').trim());
    if (!invoice || !isGuestOrder(invoice)) return c.json({ error: 'Order not found' }, 404);
    return c.json(toTrackedOrder(invoice));
  });
}
