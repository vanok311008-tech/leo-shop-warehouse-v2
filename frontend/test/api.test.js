import { afterEach, describe, expect, test } from 'bun:test';
import { apiFetch } from '../src/infrastructure/api.js';

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const realFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = realFetch;
});

describe('apiFetch', () => {
  test('turns a network failure into a readable response', async () => {
    globalThis.fetch = async () => {
      throw new TypeError('Failed to fetch');
    };
    const res = await apiFetch('/products');

    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "Немає зв'язку із сервером" });
  });

  test('replaces an HTML error page of a proxy', async () => {
    globalThis.fetch = async () =>
      new Response('<h1>Bad Gateway</h1>', { status: 502, headers: { 'Content-Type': 'text/html' } });
    const res = await apiFetch('/products');

    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'Сервер тимчасово недоступний' });
  });

  test('keeps the error of the backend', async () => {
    globalThis.fetch = async () => Response.json({ error: 'Invoice not found' }, { status: 404 });
    const res = await apiFetch('/invoices/1');

    expect(await res.json()).toEqual({ error: 'Invoice not found' });
  });
});
