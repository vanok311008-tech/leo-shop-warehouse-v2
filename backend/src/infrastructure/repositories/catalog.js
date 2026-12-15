import { getPrisma } from '../prisma.js';

export async function countProducts() {
  return getPrisma().product.count();
}

export async function applyCatalogImport({ entries, removableCategoryIds, generatedCategoryPrefix }) {
  await getPrisma().$transaction(
    async (tx) => {
      await tx.category.createMany({ data: entries.map((entry) => entry.category), skipDuplicates: true });

      for (const { product, imageUrls } of entries) {
        const images = imageUrls.map((url, index) => ({ url, isMain: index === 0 }));
        await tx.product.create({ data: { ...product, images: { create: images } } });
      }

      await tx.category.deleteMany({
        where: {
          OR: [{ id: { in: removableCategoryIds } }, { id: { startsWith: generatedCategoryPrefix } }],
          products: { none: {} },
        },
      });
    },
    // The default 5 s is too short for a first import of the whole catalog
    { timeout: 60000 },
  );
}
