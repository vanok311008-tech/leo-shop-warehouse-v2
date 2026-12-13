import { Hono } from 'hono';
import bcrypt from 'bcryptjs';
import * as users from '../../infrastructure/repositories/users.js';

export function authRoutes({ auth }) {
  return new Hono().post('/auth/login', async (c) => {
    const body = await c.req.json().catch(() => ({}));
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    const user = await users.findActiveByEmail(email);
    if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
      return c.json({ error: 'Invalid credentials' }, 401);
    }

    return c.json({
      token: auth.signToken(user),
      user: { id: user.id, name: user.name, email: user.email, role: user.role, companyName: user.companyName },
    });
  });
}
