import { Prisma } from '@prisma/client';

const PRODUCT_ERRORS = {
  P2002: 'Товар з таким артикулом або штрих-кодом вже існує',
  P2003: 'Категорію не знайдено',
};

export function describeProductError(err) {
  const known = err instanceof Prisma.PrismaClientKnownRequestError ? PRODUCT_ERRORS[err.code] : undefined;
  return known || 'Не вдалося додати товар';
}
