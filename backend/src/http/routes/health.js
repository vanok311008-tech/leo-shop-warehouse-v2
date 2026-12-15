import { Hono } from 'hono';

export function healthRoutes({ repos }) {
  return new Hono().get('/health', async (c) => {
    try {
      await repos.health.ping();
      return c.json({ status: 'ok' });
    } catch (err) {
      console.error('Health check failed:', err.message);
      return c.json({ status: 'unavailable' }, 503);
    }
  });
}
