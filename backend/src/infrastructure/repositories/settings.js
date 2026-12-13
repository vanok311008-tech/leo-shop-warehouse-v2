import { getPrisma } from '../prisma.js';

const SETTINGS_ID = 1;
const DEFAULT_THRESHOLD = 10;

const writeThreshold = (client, lowStockThreshold) =>
  client.warehouseSettings.upsert({
    where: { id: SETTINGS_ID },
    update: { lowStockThreshold },
    create: { id: SETTINGS_ID, lowStockThreshold },
  });

async function writeDiscounts(client, discounts) {
  await client.category.updateMany({ data: { partnerDiscount: 0 } });
  for (const [id, partnerDiscount] of Object.entries(discounts)) {
    await client.category.updateMany({ where: { id }, data: { partnerDiscount } });
  }
}

export async function getSettings() {
  const prisma = getPrisma();
  const [row, discounted] = await Promise.all([
    prisma.warehouseSettings.findUnique({ where: { id: SETTINGS_ID } }),
    prisma.category.findMany({ where: { partnerDiscount: { gt: 0 } } }),
  ]);

  return {
    lowStockThreshold: row?.lowStockThreshold ?? DEFAULT_THRESHOLD,
    partnerDiscounts: Object.fromEntries(discounted.map((c) => [c.id, c.partnerDiscount])),
  };
}

export async function updateSettings({ lowStockThreshold, partnerDiscounts }) {
  await getPrisma().$transaction(async (tx) => {
    if (lowStockThreshold !== undefined) await writeThreshold(tx, lowStockThreshold);
    if (partnerDiscounts !== undefined) await writeDiscounts(tx, partnerDiscounts);
  });
  return getSettings();
}

export async function hasStoredSettings() {
  return (await getPrisma().warehouseSettings.count()) > 0;
}
