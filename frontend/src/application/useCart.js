import { computed, ref, watch } from 'vue';
import { describeCartChange, MIN_CONTACT_LENGTH, reconcileCart, totalsDiffer } from '../domain/cart.js';
import { salePrice } from '../domain/product.js';
import { apiFetch } from '../infrastructure/api.js';
import { loadCart, saveCart } from '../infrastructure/storage.js';
import { singleFlight } from './singleFlight.js';
import { loadAllData } from './useAppData.js';
import { useCatalog } from './useCatalog.js';
import { onSessionEnd, useSession } from './useSession.js';
import { useToast } from './useToast.js';
import { useTracking } from './useTracking.js';

const cart = ref(loadCart());
const guestName = ref('');

onSessionEnd(() => {
  cart.value = [];
  guestName.value = '';
});

watch(cart, saveCart, { deep: true });

// A restored cart may hold outdated prices and quantities
watch(useCatalog().stockProducts, (products) => {
  const next = reconcileCart(cart.value, products);
  const change = describeCartChange(cart.value, next);
  cart.value = next;
  if (change) useToast().notifyError(change);
});

const cartTotal = computed(() => cart.value.reduce((sum, item) => sum + item.price * item.qty, 0));

const findInCart = (productId) => cart.value.find((i) => i.productId === productId);

const notifyAllInCart = (stock) => useToast().notifyError(`У кошику вже весь залишок: ${stock} шт.`);

function addToCart(product) {
  if (product.stock <= 0) return;
  const existing = findInCart(product.id);
  if (existing) {
    existing.max = product.stock;
    if (existing.qty >= product.stock) {
      existing.qty = product.stock;
      notifyAllInCart(product.stock);
      return;
    }
    existing.qty++;
  } else {
    cart.value.push({
      productId: product.id,
      name: product.name,
      sku: product.sku,
      price: salePrice(product),
      qty: 1,
      max: product.stock,
    });
  }
  useToast().notify(`Додано в кошик: ${product.name}`);
}

function changeQty(productId, delta) {
  const item = findInCart(productId);
  if (!item) return;
  if (item.qty + delta < 1) removeFromCart(productId);
  else if (item.qty + delta > item.max) notifyAllInCart(item.max);
  else item.qty += delta;
}

function clampQty(item) {
  item.qty = Math.min(Math.max(Math.trunc(Number(item.qty)) || 1, 1), item.max);
}

function removeFromCart(productId) {
  cart.value = cart.value.filter((i) => i.productId !== productId);
}

async function submitOrder() {
  if (!cart.value.length) return;
  const { currentUser, activeTab } = useSession();
  const { notify, notifyError } = useToast();
  const contact = guestName.value.trim();

  if (!currentUser.value && contact.length < MIN_CONTACT_LENGTH) {
    notifyError('Вкажіть ПІБ або телефон для резерву');
    return;
  }

  const expectedTotal = cartTotal.value;
  const res = await apiFetch('/invoices', {
    method: 'POST',
    body: {
      type: 'outgoing',
      counterparty: currentUser.value ? currentUser.value.companyName || currentUser.value.name : contact,
      items: cart.value.map((c) => ({ productId: c.productId, qty: c.qty })),
    },
  });
  const data = await res.json();
  if (!res.ok) {
    notifyError(data.error || 'Помилка оформлення замовлення');
    return;
  }
  cart.value = [];
  guestName.value = '';
  await loadAllData();

  if (currentUser.value) {
    activeTab.value = 'invoices';
    notify(
      totalsDiffer(expectedTotal, data.total)
        ? `Накладну ${data.id} створено, сума змінилася: ${data.total.toFixed(2)} грн`
        : `Накладну ${data.id} успішно створено!`
    );
  } else {
    await useTracking().showPlacedOrder(data.id);
    activeTab.value = 'tracking';
  }
}

const order = singleFlight(submitOrder);

export const useCart = () => ({
  cart,
  guestName,
  cartTotal,
  findInCart,
  addToCart,
  changeQty,
  clampQty,
  removeFromCart,
  submitOrder: order.run,
  orderPending: order.pending,
});
