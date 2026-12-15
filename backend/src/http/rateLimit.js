import { getConnInfo } from '@hono/node-server/conninfo';

const MAX_TRACKED_CLIENTS = 10000;

export function clientIp(c) {
  const real = c.req.header('x-real-ip');
  if (real) return real.trim();

  const forwarded = c.req.header('x-forwarded-for');
  if (forwarded) return forwarded.split(',').pop().trim();

  try {
    return getConnInfo(c).remote.address ?? 'unknown';
  } catch {
    return 'unknown';
  }
}

export function createRateLimit({ now = Date.now } = {}) {
  return ({ limit, windowMs }) => {
    const windows = new Map();

    function prune(time) {
      for (const [key, entry] of windows) {
        if (entry.resetAt <= time) windows.delete(key);
      }
    }

    return async (c, next) => {
      const time = now();
      const key = clientIp(c);
      let entry = windows.get(key);

      if (!entry || entry.resetAt <= time) {
        if (windows.size >= MAX_TRACKED_CLIENTS) prune(time);
        entry = { count: 0, resetAt: time + windowMs };
        windows.set(key, entry);
      }

      entry.count++;
      if (entry.count > limit) {
        c.header('Retry-After', String(Math.ceil((entry.resetAt - time) / 1000)));
        return c.json({ error: 'Забагато запитів, спробуйте трохи пізніше' }, 429);
      }
      await next();
    };
  };
}
