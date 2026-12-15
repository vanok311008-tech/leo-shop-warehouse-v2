import { getDbConfig, getPrisma } from '../prisma.js';

export async function ping() {
  await getPrisma().$queryRaw`SELECT 1`;
}

export function describeDatabase() {
  const { host, port, user, password, database } = getDbConfig();
  return { host, port, user, database, password: password ? '***' : '(empty)' };
}
