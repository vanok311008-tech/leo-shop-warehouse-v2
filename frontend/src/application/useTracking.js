import { ref } from 'vue';
import { apiFetch } from '../infrastructure/api.js';
import { loadLastOrder, saveLastOrder } from '../infrastructure/storage.js';

const orderNumber = ref(loadLastOrder());
const order = ref(null);
const error = ref('');

async function findOrder() {
  const id = orderNumber.value.trim();
  order.value = null;
  error.value = '';
  if (!id) return;

  const res = await apiFetch(`/orders/${encodeURIComponent(id)}`);
  if (!res.ok) {
    error.value = 'Замовлення з таким номером не знайдено';
    return;
  }
  order.value = await res.json();
}

function rememberOrder(id) {
  saveLastOrder(id);
  orderNumber.value = id;
}

export const useTracking = () => ({ orderNumber, order, error, findOrder, rememberOrder });
