import { getPrisma } from '../prisma.js';
import { toBackupDto, fromBackupDto } from '../mappers.js';

export async function dumpTables() {
  const prisma = getPrisma();
  const [users, categories, products, images, invoices, items, messages, settings] = await prisma.$transaction([
    prisma.user.findMany(),
    prisma.category.findMany(),
    prisma.product.findMany(),
    prisma.productImage.findMany(),
    prisma.invoice.findMany(),
    prisma.invoiceItem.findMany(),
    prisma.systemMessage.findMany(),
    prisma.warehouseSettings.findMany(),
  ]);
  return toBackupDto({ users, categories, products, images, invoices, items, messages, settings });
}

export async function restoreTables(backup) {
  const rows = fromBackupDto(backup);

  await getPrisma().$transaction(
    async (tx) => {
      const current = await tx.category.findMany();
      const discounts = new Map(current.map((c) => [c.id, c.partnerDiscount]));
      const categories = rows.categories.map((c) => ({
        ...c,
        partnerDiscount: c.partnerDiscount ?? discounts.get(c.id) ?? 0,
      }));

      // Children first, because the foreign keys restrict deleting referenced rows
      await tx.invoiceItem.deleteMany();
      await tx.invoice.deleteMany();
      await tx.productImage.deleteMany();
      await tx.product.deleteMany();
      await tx.category.deleteMany();
      await tx.systemMessage.deleteMany();
      await tx.user.deleteMany();

      await tx.user.createMany({ data: rows.users });
      await tx.category.createMany({ data: categories });
      if (rows.settings) {
        await tx.warehouseSettings.deleteMany();
        await tx.warehouseSettings.createMany({ data: rows.settings });
      }
      await tx.product.createMany({ data: rows.products });
      await tx.productImage.createMany({ data: rows.images });
      await tx.invoice.createMany({ data: rows.invoices });
      await tx.invoiceItem.createMany({ data: rows.items });
      await tx.systemMessage.createMany({ data: rows.messages });
    },
    { timeout: 60000 },
  );
}
