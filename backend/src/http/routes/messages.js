import { Hono } from 'hono';
import { LIMITS, tooLong } from '../../application/limits.js';

export function messageRoutes({ auth, repos }) {
  const { requireAuth, requireRole } = auth;
  const router = new Hono();

  router.get('/messages', requireAuth, async (c) =>
    c.json(await repos.messages.listLatestMessages(c.get('user').role))
  );

  router.post('/messages', requireAuth, requireRole('admin'), async (c) => {
    const user = c.get('user');
    const body = await c.req.json().catch(() => ({}));
    const text = String(body.text || '').trim();
    const toRole = ['admin', 'storekeeper', 'partner'].includes(body.toRole) ? body.toRole : 'storekeeper';
    if (!text) return c.json({ error: 'Введіть текст повідомлення' }, 400);
    if (tooLong(text, LIMITS.messageText)) {
      return c.json({ error: `Повідомлення перевищує ${LIMITS.messageText} символів` }, 400);
    }

    const id = await repos.messages.createMessage({ fromName: user.name, toRole, text });
    return c.json({ id, fromName: user.name, toRole, text }, 201);
  });

  return router;
}
