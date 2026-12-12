const { getPrisma } = require('../prisma');
const { toInvoiceDto } = require('../mappers');

async function searchInvoices({ type, q, userId }) {
  const invoices = await getPrisma().invoice.findMany({
    where: {
      userId,
      type: type || undefined,
      OR: q ? [{ id: { contains: q } }, { counterparty: { contains: q } }] : undefined,
    },
    include: { items: { include: { product: true }, orderBy: { id: 'asc' } } },
    orderBy: { createdAt: 'desc' },
  });
  return invoices.map(toInvoiceDto);
}

async function updateInvoiceStatus(id, status) {
  await getPrisma().invoice.updateMany({ where: { id }, data: { status } });
}

function bindStore(tx) {
  return {
    async findProduct(id) {
      const product = await tx.product.findUnique({ where: { id } });
      return product && { name: product.name, price: Number(product.price) };
    },
    async increaseStock(id, qty) {
      await tx.product.update({ where: { id }, data: { stock: { increment: qty } } });
    },
    async reserveStock(id, qty) {
      // The stock condition and the decrement run as one statement, so parallel orders cannot oversell
      const { count } = await tx.product.updateMany({
        where: { id, stock: { gte: qty } },
        data: { stock: { decrement: qty } },
      });
      return count === 1;
    },
    async saveInvoice({ items, ...invoice }) {
      await tx.invoice.create({ data: { ...invoice, items: { create: items } } });
    },
  };
}

function inInvoiceTransaction(work) {
  return getPrisma().$transaction((tx) => work(bindStore(tx)));
}

module.exports = { searchInvoices, updateInvoiceStatus, inInvoiceTransaction };
