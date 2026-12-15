import { Hono } from 'hono';
import { createInvoice, InvoiceError } from '../../application/createInvoice.js';
import { changeInvoiceStatus, StatusError } from '../../application/invoiceStatus.js';
import { LIMITS, tooLong } from '../../application/limits.js';
import { partnerPrice } from '../../application/partnerPricing.js';

export function invoiceRoutes({ auth, repos }) {
  const { getOptionalUser, requireAuth, requireRole } = auth;
  const router = new Hono();

  router.get('/invoices', requireAuth, requireRole('partner', 'storekeeper', 'admin'), async (c) => {
    const user = c.get('user');
    const typeFilter = String(c.req.query('type') || '').trim();
    const q = String(c.req.query('q') || '').trim().toLowerCase();
    const type = typeFilter === 'incoming' || typeFilter === 'outgoing' ? typeFilter : '';
    const userId = user.role === 'partner' ? user.id : undefined;

    return c.json(await repos.invoices.searchInvoices({ type, q, userId }));
  });

  router.post('/invoices', async (c) => {
    const user = getOptionalUser(c);
    const body = await c.req.json().catch(() => ({}));
    const type = body.type === 'incoming' ? 'incoming' : 'outgoing';
    const counterparty = String(body.counterparty || (user ? user.name : '')).trim();
    const items = Array.isArray(body.items) ? body.items : [];

    if (!items.length) return c.json({ error: 'Додайте хоча б один товар' }, 400);
    if (type === 'incoming' && (!user || !['storekeeper', 'admin'].includes(user.role))) {
      return c.json({ error: 'Прихідну накладну може створити лише комірник або адміністратор' }, 403);
    }
    if (!counterparty) return c.json({ error: 'Вкажіть ПІБ або телефон' }, 400);
    if (tooLong(counterparty, LIMITS.counterparty)) {
      return c.json({ error: `ПІБ або телефон перевищує ${LIMITS.counterparty} символів` }, 400);
    }

    let priceFor;
    if (user?.role === 'partner') {
      const { partnerDiscounts } = await repos.settings.getSettings();
      priceFor = (product) => partnerPrice(product.price, product.categoryId, partnerDiscounts);
    }

    try {
      const { id } = await createInvoice(repos.invoices.inInvoiceTransaction, {
        type,
        counterparty,
        userId: user ? user.id : null,
        items,
        priceFor,
      });
      return c.json(await repos.invoices.findInvoiceById(id), 201);
    } catch (err) {
      if (err instanceof InvoiceError) return c.json({ error: err.message }, 400);
      console.error('Invoice create error:', err.message);
      return c.json({ error: 'Не вдалося створити накладну' }, 400);
    }
  });

  router.patch('/invoices/:id/status', requireAuth, requireRole('storekeeper', 'admin'), async (c) => {
    const id = c.req.param('id');
    const body = await c.req.json().catch(() => ({}));
    const status = String(body.status || '');

    try {
      return c.json(await changeInvoiceStatus(repos.invoices.inInvoiceTransaction, { id, status }));
    } catch (err) {
      if (err instanceof StatusError) return c.json({ error: err.message }, err.httpStatus);
      console.error('Invoice status error:', err.message);
      return c.json({ error: 'Не вдалося змінити статус накладної' }, 500);
    }
  });

  return router;
}
