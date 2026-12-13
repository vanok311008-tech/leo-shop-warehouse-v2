import { describe, expect, test } from 'bun:test';
import { changeInvoiceStatus, nextStatuses, StatusError } from '../src/application/invoiceStatus.js';

function fakeStore(invoice) {
  const returned = [];
  const store = {
    findInvoice: async () => invoice,
    moveStatus: async () => true,
    increaseStock: async (id, qty) => returned.push([id, qty]),
    reserveStock: async () => false,
  };
  return { returned, inTransaction: (work) => work(store) };
}

const items = [{ productId: 1, qty: 2, productName: 'Lamp' }];

describe('invoice status', () => {
  test('moves only forward or to cancelled', () => {
    expect(nextStatuses('outgoing', 'new')).toEqual(['processing', 'cancelled']);
    expect(nextStatuses('outgoing', 'completed')).toEqual([]);
    expect(nextStatuses('incoming', 'completed')).toEqual(['cancelled']);
    expect(nextStatuses('outgoing', 'cancelled')).toEqual([]);
  });

  test('returns stock when an outgoing invoice is cancelled', async () => {
    const { returned, inTransaction } = fakeStore({ type: 'outgoing', status: 'new', items });
    await changeInvoiceStatus(inTransaction, { id: 'INV-1', status: 'cancelled' });

    expect(returned).toEqual([[1, 2]]);
  });

  test('refuses to cancel an incoming invoice whose goods are gone', async () => {
    const { inTransaction } = fakeStore({ type: 'incoming', status: 'completed', items });
    await expect(changeInvoiceStatus(inTransaction, { id: 'INV-1', status: 'cancelled' })).rejects.toThrow(
      StatusError
    );
  });

  test('reports a missing invoice as 404', async () => {
    const { inTransaction } = fakeStore(null);
    await expect(changeInvoiceStatus(inTransaction, { id: 'INV-1', status: 'processing' })).rejects.toMatchObject({
      httpStatus: 404,
    });
  });
});
