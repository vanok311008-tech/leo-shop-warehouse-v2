const { Badge } = require('@prisma/client');
const { getPrisma } = require('../prisma');
const { toProductDto } = require('../mappers');

const IMAGE_ORDER = [{ isMain: 'desc' }, { id: 'asc' }];

async function searchProducts({ q, category, badge }) {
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

async function createProduct(data, mainImageUrl) {
  const product = await getPrisma().product.create({
    data: { ...data, images: { create: { url: mainImageUrl, isMain: true } } },
  });
  return product.id;
}

async function productExists(id) {
  return (await getPrisma().product.count({ where: { id } })) > 0;
}

async function addProductImage(productId, url) {
  await getPrisma().productImage.create({ data: { productId, url } });
}

async function listImageUrls(productId) {
  const images = await getPrisma().productImage.findMany({ where: { productId }, orderBy: IMAGE_ORDER });
  return images.map((image) => image.url);
}

module.exports = { searchProducts, createProduct, productExists, addProductImage, listImageUrls };
