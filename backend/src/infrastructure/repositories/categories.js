const { getPrisma } = require('../prisma');

function listCategories() {
  return getPrisma().category.findMany({ orderBy: { name: 'asc' } });
}

module.exports = { listCategories };
