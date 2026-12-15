import { expect, test } from 'bun:test';

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const { useCart } = await import('../src/application/useCart.js');
const { useToast } = await import('../src/application/useToast.js');

test('never puts more into the cart than is in stock', () => {
  const { cart, addToCart } = useCart();
  const product = { id: 1, name: 'Lamp', sku: 'L-1', price: 100, stock: 2 };

  addToCart(product);
  addToCart(product);
  addToCart(product);

  expect(cart.value[0].qty).toBe(2);
  expect(useToast().toast.value.message).toBe('У кошику вже весь залишок: 2 шт.');
});
