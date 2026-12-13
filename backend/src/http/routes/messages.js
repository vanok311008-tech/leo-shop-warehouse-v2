import { Hono } from 'hono';
import * as messages from '../../infrastructure/repositories/messages.js';

export function messageRoutes({ auth }) {
  const { requireAuth, requireRole } = auth;
  const router = new Hono();

  router.get('/messages', requireAuth, async (c) =>
    c.json(await messages.listLatestMessages(c.get('user').role))
  );

  router.post('/messages', requireAuth, requireRole('admin'), async (c) => {
    const user = c.get('user');
    const body = await c.req.json().catch(() => ({}));
    const text = String(body.text || '').trim();
    const toRole = ['admin', 'storekeeper', 'partner'].includes(body.toRole) ? body.toRole : 'storekeeper';
    if (!text) return c.json({ error: 'Message text is required' }, 400);

    const id = await messages.createMessage({ fromName: user.name, toRole, text });
    return c.json({ id, from_name: user.name, to_role: toRole, text }, 201);
  });

  return router;
}
