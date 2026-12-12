const { MAX_INT, toNumber, isPrice } = require('./numbers');
const { createInvoiceNumber } = require('./invoiceNumber');

const NUMBER_ATTEMPTS = 5;

class InvoiceError extends Error {}
class DuplicateInvoiceIdError extends Error {}

const isProductId = (value) => Number.isInteger(value) && value > 0 && value <= MAX_INT;

async function saveOrder(store, { type, counterparty, userId, items }) {
  let total = 0;
  const prepared = [];

  for (const raw of items) {
    const productId = Number(raw?.productId);
    const qty = toNumber(raw?.qty);
    if (!productId || !Number.isInteger(qty) || qty <= 0 || qty > MAX_INT) {
      throw new InvoiceError('Invalid productId or qty');
    }

    const purchasePrice = toNumber(raw.price);
    if (type === 'incoming' && !(isPrice(purchasePrice) && purchasePrice >= 0.01)) {
      throw new InvoiceError('Purchase price must be greater than 0');
    }

    const product = isProductId(productId) ? await store.findProduct(productId) : null;
    if (!product) throw new InvoiceError(`Product ${productId} not found`);

    if (type === 'incoming') {
      await store.increaseStock(productId, qty);
    } else if (!(await store.reserveStock(productId, qty))) {
      throw new InvoiceError(`Insufficient stock for ${product.name}`);
    }

    const price = type === 'incoming' ? purchasePrice : product.price;
    total += price * qty;
    prepared.push({ productId, qty, price });
  }

  const id = createInvoiceNumber();
  const status = type === 'incoming' ? 'completed' : 'new';
  await store.saveInvoice({ id, type, status, counterparty, userId, total, items: prepared });

  return { id, type, status, counterparty, total, items: prepared };
}

async function createInvoice(inTransaction, order) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await inTransaction((store) => saveOrder(store, order));
    } catch (err) {
      if (!(err instanceof DuplicateInvoiceIdError) || attempt === NUMBER_ATTEMPTS) throw err;
    }
  }
}

module.exports = { createInvoice, InvoiceError, DuplicateInvoiceIdError, isProductId };
