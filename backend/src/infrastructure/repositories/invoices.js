import { Prisma } from '@prisma/client';
import { getPrisma } from '../prisma.js';
import { toInvoiceDto } from '../mappers.js';
import { DuplicateInvoiceIdError } from '../../application/createInvoice.js';

const WITH_ITEMS = { items: { include: { product: true }, orderBy: { id: 'asc' } } };

export async function findInvoiceById(id) {
  const invoice = await getPrisma().invoice.findUnique({ where: { id }, include: WITH_ITEMS });
  return invoice && toInvoiceDto(invoice);
}

export async function searchInvoices({ type, q, userId }) {
  const invoices = await getPrisma().invoice.findMany({
    where: {
      userId,
      type: type || undefined,
      OR: q ? [{ id: { contains: q } }, { counterparty: { contains: q } }] : undefined,
    },
    include: WITH_ITEMS,
    orderBy: { createdAt: 'desc' },
  });
  return invoices.map(toInvoiceDto);
}

function bindStore(tx) {
  return {
    async findProduct(id) {
      const product = await tx.product.findUnique({ where: { id } });
      return product && { name: product.name, price: Number(product.price), categoryId: product.categoryId };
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
      try {
        await tx.invoice.create({ data: { ...invoice, items: { create: items } } });
      } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
          throw new DuplicateInvoiceIdError();
        }
        throw err;
      }
    },
    async findInvoice(id) {
      const invoice = await tx.invoice.findUnique({
        where: { id },
        include: { items: { include: { product: true } } },
      });
      return (
        invoice && {
          type: invoice.type,
          status: invoice.status,
          items: invoice.items.map(({ productId, qty, product }) => ({ productId, qty, productName: product.name })),
        }
      );
    },
    async moveStatus(id, from, to) {
      const { count } = await tx.invoice.updateMany({ where: { id, status: from }, data: { status: to } });
      return count === 1;
    },
  };
}

export function inInvoiceTransaction(work) {
  return getPrisma().$transaction((tx) => work(bindStore(tx)));
}
