const FORWARD = { new: 'processing', processing: 'shipped', shipped: 'completed' };

export class StatusError extends Error {
  constructor(message, httpStatus = 400) {
    super(message);
    this.httpStatus = httpStatus;
  }
}

export function nextStatuses(type, status) {
  if (status === 'cancelled') return [];
  if (FORWARD[status]) return [FORWARD[status], 'cancelled'];
  // Incoming invoices are created as completed, so that is the only point where they can be reverted
  return type === 'incoming' ? ['cancelled'] : [];
}

async function revertStock(store, { type, items }) {
  for (const { productId, qty, productName } of items) {
    if (type === 'outgoing') {
      await store.increaseStock(productId, qty);
    } else if (!(await store.reserveStock(productId, qty))) {
      throw new StatusError(`Недостатньо залишку для скасування: ${productName}`);
    }
  }
}

export async function changeInvoiceStatus(inTransaction, { id, status }) {
  return inTransaction(async (store) => {
    const invoice = await store.findInvoice(id);
    if (!invoice) throw new StatusError('Накладну не знайдено', 404);
    if (!nextStatuses(invoice.type, invoice.status).includes(status)) {
      throw new StatusError('Така зміна статусу накладної неможлива');
    }
    if (!(await store.moveStatus(id, invoice.status, status))) {
      throw new StatusError('Статус накладної вже змінено', 409);
    }
    if (status === 'cancelled') await revertStock(store, invoice);

    return { id, status };
  });
}
