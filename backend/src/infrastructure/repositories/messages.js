const { getPrisma } = require('../prisma');
const { toMessageDto } = require('../mappers');

async function listLatestMessages(role) {
  const messages = await getPrisma().systemMessage.findMany({
    where: role === 'admin' ? undefined : { toRole: role },
    orderBy: { id: 'desc' },
    take: 50,
  });
  return messages.map(toMessageDto);
}

async function createMessage({ fromName, toRole, text }) {
  const message = await getPrisma().systemMessage.create({ data: { fromName, toRole, text } });
  return message.id;
}

module.exports = { listLatestMessages, createMessage };
