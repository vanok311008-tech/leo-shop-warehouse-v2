import { computed, ref } from 'vue';
import { salePrice } from '../domain/product.js';
import { apiFetch } from '../infrastructure/api.js';
import { loadAllData } from './useAppData.js';
import { onSessionEnd, useSession } from './useSession.js';
import { useToast } from './useToast.js';
import { useTracking } from './useTracking.js';

const cart = ref([]);
const guestName = ref('');

onSessionEnd(() => {
  cart.value = [];
});

const cartTotal = computed(() => cart.value.reduce((sum, item) => sum + item.price * item.qty, 0));

function addToCart(product) {
  if (product.stock <= 0) return;
  const existing = cart.value.find((i) => i.productId === product.id);
  if (existing) {
    existing.max = product.stock;
    if (existing.qty < product.stock) existing.qty++;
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

function clampQty(item) {
  item.qty = Math.min(Math.max(Math.trunc(Number(item.qty)) || 1, 1), item.max);
}

function removeFromCart(productId) {
  cart.value = cart.value.filter((i) => i.productId !== productId);
}

async function submitOrder() {
  if (!cart.value.length) return;
  const { currentUser, activeTab } = useSession();
  const { notify } = useToast();
  const counterparty = currentUser.value
    ? currentUser.value.companyName || currentUser.value.name
    : guestName.value.trim() || 'Роздрібний клієнт Leo Shop';

  const res = await apiFetch('/invoices', {
    method: 'POST',
    body: {
      type: 'outgoing',
      counterparty,
      items: cart.value.map((c) => ({ productId: c.productId, qty: c.qty })),
    },
  });
  const data = await res.json();
  if (!res.ok) {
    notify(data.error || 'Помилка оформлення замовлення');
    return;
  }
  cart.value = [];
  guestName.value = '';
  await loadAllData();

  if (currentUser.value) {
    activeTab.value = 'invoices';
  } else {
    const { rememberOrder, findOrder } = useTracking();
    rememberOrder(data.id);
    await findOrder();
    activeTab.value = 'tracking';
  }
  notify(`Накладну ${data.id} успішно створено!`);
}

export const useCart = () => ({ cart, guestName, cartTotal, addToCart, clampQty, removeFromCart, submitOrder });
