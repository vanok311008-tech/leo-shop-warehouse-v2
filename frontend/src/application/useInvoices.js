import { ref } from 'vue';
import { apiFetch } from '../infrastructure/api.js';
import { useCatalog } from './useCatalog.js';
import { onSessionEnd, useSession } from './useSession.js';
import { useToast } from './useToast.js';

const invoices = ref([]);
const typeFilter = ref('');
const searchQuery = ref('');
const selectedInvoice = ref(null);

onSessionEnd(() => {
  invoices.value = [];
  selectedInvoice.value = null;
});

async function fetchInvoices() {
  const { currentUser, logout } = useSession();
  if (!currentUser.value) {
    invoices.value = [];
    return;
  }

  const params = new URLSearchParams();
  if (typeFilter.value) params.set('type', typeFilter.value);
  if (searchQuery.value.trim()) params.set('q', searchQuery.value.trim());

  const res = await apiFetch(`/invoices?${params}`);
  if (res.status === 401) {
    logout();
    return;
  }
  invoices.value = res.ok ? await res.json() : [];
  if (selectedInvoice.value) {
    const updated = invoices.value.find((i) => i.id === selectedInvoice.value.id);
    if (updated) selectedInvoice.value = updated;
  }
}

async function updateStatus(id, status) {
  const res = await apiFetch(`/invoices/${id}/status`, { method: 'PATCH', body: { status } });
  const data = await res.json();
  await Promise.all([fetchInvoices(), useCatalog().fetchProducts()]);
  useToast().notify(res.ok ? `Статус накладної ${id} змінено на ${status}` : data.error || 'Помилка зміни статусу');
}

function cancelInvoice(id) {
  if (window.confirm(`Скасувати накладну ${id}? Цю дію не можна відмінити`)) {
    updateStatus(id, 'cancelled');
  }
}

export const useInvoices = () => ({
  invoices,
  typeFilter,
  searchQuery,
  selectedInvoice,
  fetchInvoices,
  updateStatus,
  cancelInvoice,
});
