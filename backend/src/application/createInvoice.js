const MAX_ID = 2147483647;

class InvoiceError extends Error {}

const isProductId = (value) => Number.isInteger(value) && value > 0 && value <= MAX_ID;

async function createInvoice(inTransaction, { type, counterparty, userId, items }) {
  return inTransaction(async (store) => {
    let total = 0;
    const prepared = [];

    for (const raw of items) {
      const productId = Number(raw?.productId);
      const qty = Number(raw?.qty);
      if (!productId || !Number.isInteger(qty) || qty <= 0) {
        throw new InvoiceError('Invalid productId or qty');
      }

      const product = isProductId(productId) ? await store.findProduct(productId) : null;
      if (!product) throw new InvoiceError(`Product ${productId} not found`);

      if (type === 'incoming') {
        await store.increaseStock(productId, qty);
      } else if (!(await store.reserveStock(productId, qty))) {
        throw new InvoiceError(`Insufficient stock for ${product.name}`);
      }

      const price = type === 'incoming' && raw.price !== undefined ? Number(raw.price) : product.price;
      total += price * qty;
      prepared.push({ productId, qty, price });
    }

    const id = `INV-${Date.now().toString().slice(-6)}`;
    const status = type === 'incoming' ? 'completed' : 'new';
    await store.saveInvoice({ id, type, status, counterparty, userId, total, items: prepared });

    return { id, type, status, counterparty, total, items: prepared };
  });
}

module.exports = { createInvoice, InvoiceError, isProductId };
