import { Hono } from 'hono';
import bcrypt from 'bcryptjs';

const LOGIN_LIMIT = { limit: 10, windowMs: 60000 };

export function authRoutes({ auth, repos, rateLimit }) {
  return new Hono().post('/auth/login', rateLimit(LOGIN_LIMIT), async (c) => {
    const body = await c.req.json().catch(() => ({}));
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    const user = await repos.users.findActiveByEmail(email);
    if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
      return c.json({ error: 'Невірний email або пароль' }, 401);
    }

    return c.json({
      token: auth.signToken(user),
      user: { id: user.id, name: user.name, email: user.email, role: user.role, companyName: user.companyName },
    });
  });
}
