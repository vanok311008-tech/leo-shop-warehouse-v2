const { getPrisma } = require('../prisma');
const { toUserDto } = require('../mappers');

function findActiveByEmail(email) {
  return getPrisma().user.findFirst({ where: { email, active: true } });
}

async function listUsers() {
  const users = await getPrisma().user.findMany({ orderBy: { id: 'asc' } });
  return users.map(toUserDto);
}

module.exports = { findActiveByEmail, listUsers };
