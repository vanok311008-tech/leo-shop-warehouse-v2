import { ref } from 'vue';
import { apiFetch } from '../infrastructure/api.js';
import { loadLastOrder, saveLastOrder } from '../infrastructure/storage.js';
import { onSessionEnd } from './useSession.js';
import { useToast } from './useToast.js';

const orderNumber = ref(loadLastOrder());
const order = ref(null);
const error = ref('');
const placedOrderId = ref('');

onSessionEnd(() => {
  order.value = null;
  error.value = '';
  placedOrderId.value = '';
});

async function findOrder() {
  const id = orderNumber.value.trim();
  order.value = null;
  error.value = '';
  if (id !== placedOrderId.value) placedOrderId.value = '';
  if (!id) return;

  const res = await apiFetch(`/orders/${encodeURIComponent(id)}`);
  if (!res.ok) {
    error.value = res.status === 404 ? 'Замовлення з таким номером не знайдено' : (await res.json()).error;
    return;
  }
  order.value = await res.json();
}

async function showPlacedOrder(id) {
  saveLastOrder(id);
  orderNumber.value = id;
  placedOrderId.value = id;
  await findOrder();
}

async function copyOrderNumber() {
  const { notify, notifyError } = useToast();
  try {
    await navigator.clipboard.writeText(placedOrderId.value);
    notify('Номер замовлення скопійовано');
  } catch {
    notifyError('Не вдалося скопіювати, виділіть номер вручну');
  }
}

export const useTracking = () => ({
  orderNumber,
  order,
  error,
  placedOrderId,
  findOrder,
  showPlacedOrder,
  copyOrderNumber,
});
