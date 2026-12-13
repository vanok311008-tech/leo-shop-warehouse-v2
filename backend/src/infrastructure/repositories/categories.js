import { getPrisma } from '../prisma.js';

export function listCategories() {
  // The list is public, so partner discounts must not get into it
  return getPrisma().category.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } });
}
