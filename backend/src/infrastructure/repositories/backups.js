const { getPrisma } = require('../prisma');
const { toBackupDto } = require('../mappers');

async function dumpTables() {
  const prisma = getPrisma();
  const [products, images, invoices, items] = await prisma.$transaction([
    prisma.product.findMany(),
    prisma.productImage.findMany(),
    prisma.invoice.findMany(),
    prisma.invoiceItem.findMany(),
  ]);
  return toBackupDto({ products, images, invoices, items });
}

module.exports = { dumpTables };
