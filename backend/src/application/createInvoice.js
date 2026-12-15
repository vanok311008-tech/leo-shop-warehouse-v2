import { MAX_INT, toNumber, isPrice } from './numbers.js';
import { fromKopecks, MAX_TOTAL_KOPECKS, toKopecks } from './money.js';
import { createInvoiceNumber } from './invoiceNumber.js';

const NUMBER_ATTEMPTS = 5;

export class InvoiceError extends Error {}
export class DuplicateInvoiceIdError extends Error {}

export const isProductId = (value) => Number.isInteger(value) && value > 0 && value <= MAX_INT;

const retailPrice = (product) => product.price;

async function saveOrder(store, { type, counterparty, userId, items, priceFor = retailPrice }) {
  let totalKopecks = 0;
  const prepared = [];

  for (const raw of items) {
    const productId = Number(raw?.productId);
    const qty = toNumber(raw?.qty);
    if (!productId || !Number.isInteger(qty) || qty <= 0 || qty > MAX_INT) {
      throw new InvoiceError('Некоректний товар або кількість');
    }

    const purchasePrice = toNumber(raw.price);
    if (type === 'incoming' && !(isPrice(purchasePrice) && purchasePrice >= 0.01)) {
      throw new InvoiceError('Закупівельна ціна має бути більшою за 0');
    }

    const product = isProductId(productId) ? await store.findProduct(productId) : null;
    if (!product) throw new InvoiceError(`Товар ${productId} не знайдено`);

    const priceKopecks = toKopecks(type === 'incoming' ? purchasePrice : priceFor(product));
    totalKopecks += priceKopecks * qty;
    if (totalKopecks > MAX_TOTAL_KOPECKS) throw new InvoiceError('Сума накладної перевищує допустиму');

    if (type === 'incoming') {
      await store.increaseStock(productId, qty);
    } else if (!(await store.reserveStock(productId, qty))) {
      throw new InvoiceError(`Недостатньо залишку: ${product.name}`);
    }

    prepared.push({ productId, qty, price: fromKopecks(priceKopecks) });
  }

  const id = createInvoiceNumber();
  const status = type === 'incoming' ? 'completed' : 'new';
  await store.saveInvoice({ id, type, status, counterparty, userId, total: fromKopecks(totalKopecks), items: prepared });

  return { id, type, status, counterparty, total: totalKopecks / 100, items: prepared };
}

export async function createInvoice(inTransaction, order) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await inTransaction((store) => saveOrder(store, order));
    } catch (err) {
      if (!(err instanceof DuplicateInvoiceIdError) || attempt === NUMBER_ATTEMPTS) throw err;
    }
  }
}
