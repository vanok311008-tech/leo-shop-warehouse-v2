import { Badge } from '@prisma/client';
import { getPrisma } from '../prisma.js';
import { toProductDto } from '../mappers.js';

const IMAGE_ORDER = [{ isMain: 'desc' }, { id: 'asc' }];

export async function searchProducts({ q, category, badge }) {
  if (badge && !Object.values(Badge).includes(badge)) return [];

  const products = await getPrisma().product.findMany({
    where: {
      categoryId: category || undefined,
      badge: badge || undefined,
      OR: q ? [{ name: { contains: q } }, { sku: { contains: q } }, { barcode: { contains: q } }] : undefined,
    },
    include: { category: true, images: { orderBy: IMAGE_ORDER } },
    orderBy: { id: 'desc' },
  });
  return products.map(toProductDto);
}

export async function findProductById(id) {
  const product = await getPrisma().product.findUnique({
    where: { id },
    include: { category: true, images: { orderBy: IMAGE_ORDER } },
  });
  return product && toProductDto(product);
}

export async function createProduct(data) {
  const product = await getPrisma().product.create({ data });
  return product.id;
}

export async function updateProductBadge(id, badge) {
  await getPrisma().product.update({ where: { id }, data: { badge } });
}

export async function productExists(id) {
  return (await getPrisma().product.count({ where: { id } })) > 0;
}

export async function addProductImage(productId, url) {
  const { productImage } = getPrisma();
  const hasMain = (await productImage.count({ where: { productId, isMain: true } })) > 0;
  await productImage.create({ data: { productId, url, isMain: !hasMain } });
}

export async function listImageUrls(productId) {
  const images = await getPrisma().productImage.findMany({ where: { productId }, orderBy: IMAGE_ORDER });
  return images.map((image) => image.url);
}
