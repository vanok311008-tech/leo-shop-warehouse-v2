import jwt from 'jsonwebtoken';

export function createAuth(jwtSecret) {
  function getOptionalUser(c) {
    const auth = c.req.header('Authorization');
    if (!auth || !auth.startsWith('Bearer ')) return null;
    try {
      return jwt.verify(auth.slice(7), jwtSecret);
    } catch {
      return null;
    }
  }

  async function requireAuth(c, next) {
    const user = getOptionalUser(c);
    if (!user) return c.json({ error: 'Потрібно увійти в систему' }, 401);
    c.set('user', user);
    await next();
  }

  const requireRole =
    (...roles) =>
    async (c, next) => {
      const user = c.get('user');
      if (!user || !roles.includes(user.role)) {
        return c.json({ error: 'Недостатньо прав для цієї дії' }, 403);
      }
      await next();
    };

  const signToken = ({ id, name, role }) => jwt.sign({ id, name, role }, jwtSecret, { expiresIn: '12h' });

  return { getOptionalUser, requireAuth, requireRole, signToken };
}
