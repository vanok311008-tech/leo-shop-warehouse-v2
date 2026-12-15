import { describe, expect, test } from 'bun:test';
import { createInvoice, DuplicateInvoiceIdError, InvoiceError } from '../src/application/createInvoice.js';

function fakeStore({ stock = 10, duplicates = 0 } = {}) {
  const state = { stock, saved: [], attempts: 0 };
  const store = {
    findProduct: async (id) => (id === 1 ? { name: 'Lamp', price: 100, categoryId: 'light' } : null),
    increaseStock: async (id, qty) => {
      state.stock += qty;
    },
    reserveStock: async (id, qty) => {
      if (state.stock < qty) return false;
      state.stock -= qty;
      return true;
    },
    saveInvoice: async (invoice) => {
      state.attempts++;
      if (state.attempts <= duplicates) throw new DuplicateInvoiceIdError();
      state.saved.push(invoice);
    },
  };
  return { state, inTransaction: (work) => work(store) };
}

const order = (extra) => ({
  type: 'outgoing',
  counterparty: 'Buyer',
  userId: null,
  items: [{ productId: 1, qty: 3 }],
  ...extra,
});

describe('createInvoice', () => {
  test('takes the retail price and reserves stock', async () => {
    const { state, inTransaction } = fakeStore();
    const invoice = await createInvoice(inTransaction, order());

    expect(invoice.total).toBe(300);
    expect(invoice.status).toBe('new');
    expect(state.stock).toBe(7);
  });

  test('applies the price resolver to outgoing invoices only', async () => {
    const priceFor = (product) => product.price * 0.9;

    const outgoing = await createInvoice(fakeStore().inTransaction, order({ priceFor }));
    const incoming = await createInvoice(
      fakeStore().inTransaction,
      order({ priceFor, type: 'incoming', items: [{ productId: 1, qty: 2, price: 50 }] })
    );

    expect(outgoing.total).toBe(270);
    expect(incoming.total).toBe(100);
    expect(incoming.status).toBe('completed');
  });

  test('sums money in whole kopecks and stores it as decimal strings', async () => {
    const { state, inTransaction } = fakeStore({ stock: 100 });
    const priceFor = () => 0.1;
    const invoice = await createInvoice(inTransaction, order({ priceFor, items: [{ productId: 1, qty: 3 }] }));

    expect(invoice.total).toBe(0.3);
    expect(state.saved[0]).toMatchObject({ total: '0.30', items: [{ productId: 1, qty: 3, price: '0.10' }] });
  });

  test('rejects a total that does not fit the column', async () => {
    const { state, inTransaction } = fakeStore({ stock: 2147483647 });
    const priceFor = () => 99999999.99;
    const big = order({ priceFor, items: [{ productId: 1, qty: 2147483647 }] });

    await expect(createInvoice(inTransaction, big)).rejects.toThrow('Сума накладної перевищує допустиму');
    expect(state.stock).toBe(2147483647);
  });

  test('rejects an order larger than the stock', async () => {
    const { inTransaction } = fakeStore({ stock: 2 });
    await expect(createInvoice(inTransaction, order())).rejects.toThrow(InvoiceError);
  });

  test('requires a purchase price for incoming invoices', async () => {
    const { inTransaction } = fakeStore();
    await expect(createInvoice(inTransaction, order({ type: 'incoming' }))).rejects.toThrow(
      'Закупівельна ціна має бути більшою за 0'
    );
  });

  test('retries with a new number on a duplicate id', async () => {
    const { state, inTransaction } = fakeStore({ duplicates: 2 });
    await createInvoice(inTransaction, order());

    expect(state.attempts).toBe(3);
    expect(state.saved).toHaveLength(1);
  });
});
