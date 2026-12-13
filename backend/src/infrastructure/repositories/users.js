import { getPrisma } from '../prisma.js';
import { toUserDto } from '../mappers.js';

export function findActiveByEmail(email) {
  return getPrisma().user.findFirst({ where: { email, active: true } });
}

export async function listUsers() {
  const users = await getPrisma().user.findMany({ orderBy: { id: 'asc' } });
  return users.map(toUserDto);
}
