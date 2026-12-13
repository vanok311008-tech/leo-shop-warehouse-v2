import { Prisma } from '@prisma/client';

const PRODUCT_ERRORS = {
  P2002: 'Product with this SKU or barcode already exists',
  P2003: 'Category not found',
};

export function describeProductError(err) {
  const known = err instanceof Prisma.PrismaClientKnownRequestError ? PRODUCT_ERRORS[err.code] : undefined;
  return known || 'Failed to create product';
}
