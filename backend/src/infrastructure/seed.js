const bcrypt = require('bcryptjs');
const { getPrisma } = require('./prisma');

const DEMO_CATEGORIES = [
  { id: 'blackout', name: 'Blackout Goods' },
  { id: 'appliances', name: 'Home Appliances' },
  { id: 'new-year', name: 'New Year & Christmas' },
  { id: 'garden', name: 'Garden & Yard' },
  { id: 'kitchen', name: 'Kitchen & Tableware' },
  { id: 'toys', name: 'Toys' },
];

const DEMO_USERS = [
  { name: 'Warehouse Admin', email: 'admin@leoshop.ua', role: 'admin', companyName: 'Leo Shop HQ' },
  { name: 'Storekeeper Oleh', email: 'sklad@leoshop.ua', role: 'storekeeper', companyName: 'Warehouse #1' },
  { name: 'Partner SvitloTrade', email: 'partner@leoshop.ua', role: 'partner', companyName: 'SvitloTrade LLC' },
];

async function seedDatabase() {
  const prisma = getPrisma();

  if ((await prisma.category.count()) === 0) {
    await prisma.category.createMany({ data: DEMO_CATEGORIES });
  }

  if ((await prisma.user.count()) === 0) {
    const passwordHash = bcrypt.hashSync('123456', 10);
    await prisma.user.createMany({ data: DEMO_USERS.map((user) => ({ ...user, passwordHash })) });
  }

  if ((await prisma.systemMessage.count()) === 0) {
    await prisma.systemMessage.create({
      data: {
        fromName: 'Warehouse Admin',
        toRole: 'storekeeper',
        text: 'Check blackout goods stock levels before evening shift.',
      },
    });
  }
}

module.exports = { seedDatabase };
