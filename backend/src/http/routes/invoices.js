import { Hono } from 'hono';
import { createInvoice, InvoiceError } from '../../application/createInvoice.js';
import { changeInvoiceStatus, StatusError } from '../../application/invoiceStatus.js';
import { partnerPrice } from '../../application/partnerPricing.js';
import * as invoices from '../../infrastructure/repositories/invoices.js';

export function invoiceRoutes({ auth, settings }) {
  const { getOptionalUser, requireAuth, requireRole } = auth;
  const router = new Hono();

  router.get('/invoices', requireAuth, requireRole('partner', 'storekeeper', 'admin'), async (c) => {
    const user = c.get('user');
    const typeFilter = String(c.req.query('type') || '').trim();
    const q = String(c.req.query('q') || '').trim().toLowerCase();
    const type = typeFilter === 'incoming' || typeFilter === 'outgoing' ? typeFilter : '';
    const userId = user.role === 'partner' ? user.id : undefined;

    return c.json(await invoices.searchInvoices({ type, q, userId }));
  });

  router.post('/invoices', async (c) => {
    const user = getOptionalUser(c);
    const body = await c.req.json().catch(() => ({}));
    const type = body.type === 'incoming' ? 'incoming' : 'outgoing';
    const counterparty = String(body.counterparty || (user ? user.name : 'Guest Customer')).trim();
    const items = Array.isArray(body.items) ? body.items : [];

    if (!items.length) return c.json({ error: 'Invoice items are required' }, 400);
    if (type === 'incoming' && (!user || !['storekeeper', 'admin'].includes(user.role))) {
      return c.json({ error: 'Only storekeeper or admin can create incoming invoices' }, 403);
    }

    let priceFor;
    if (user?.role === 'partner') {
      const { partnerDiscounts } = await settings.getSettings();
      priceFor = (product) => partnerPrice(product.price, product.categoryId, partnerDiscounts);
    }

    try {
      const invoice = await createInvoice(invoices.inInvoiceTransaction, {
        type,
        counterparty,
        userId: user ? user.id : null,
        items,
        priceFor,
      });
      return c.json(invoice, 201);
    } catch (err) {
      if (err instanceof InvoiceError) return c.json({ error: err.message }, 400);
      console.error('Invoice create error:', err.message);
      return c.json({ error: 'Failed to create invoice' }, 400);
    }
  });

  router.patch('/invoices/:id/status', requireAuth, requireRole('storekeeper', 'admin'), async (c) => {
    const id = c.req.param('id');
    const body = await c.req.json().catch(() => ({}));
    const status = String(body.status || '');

    try {
      return c.json(await changeInvoiceStatus(invoices.inInvoiceTransaction, { id, status }));
    } catch (err) {
      if (err instanceof StatusError) return c.json({ error: err.message }, err.httpStatus);
      console.error('Invoice status error:', err.message);
      return c.json({ error: 'Failed to update invoice status' }, 500);
    }
  });

  return router;
}
