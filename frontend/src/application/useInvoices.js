import { ref } from 'vue';
import { cancelWarning, STATUS_LABELS } from '../domain/labels.js';
import { apiFetch } from '../infrastructure/api.js';
import { debounce } from './debounce.js';
import { latestOnly } from './latestOnly.js';
import { notifyFailure } from './notifyFailure.js';
import { useCatalog } from './useCatalog.js';
import { useConfirm } from './useConfirm.js';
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

const invoicesRequest = latestOnly(
  () => {
    if (!useSession().currentUser.value) return null;
    const params = new URLSearchParams();
    if (typeFilter.value) params.set('type', typeFilter.value);
    if (searchQuery.value.trim()) params.set('q', searchQuery.value.trim());
    return apiFetch(`/invoices?${params}`);
  },
  async (res) => {
    if (!res) {
      invoices.value = [];
      return;
    }
    if (res.status === 401) {
      useSession().logout();
      return;
    }
    if (!res.ok) await notifyFailure(res, 'Не вдалося завантажити накладні');
    invoices.value = res.ok ? await res.json() : [];

    const updated = invoices.value.find((i) => i.id === selectedInvoice.value?.id);
    if (updated) selectedInvoice.value = updated;
  }
);

const fetchInvoices = invoicesRequest.run;
const searchInvoices = debounce(fetchInvoices);

async function updateStatus(id, status) {
  const res = await apiFetch(`/invoices/${id}/status`, { method: 'PATCH', body: { status } });
  const data = await res.json();
  await Promise.all([fetchInvoices(), useCatalog().refreshProducts()]);

  const { notify, notifyError } = useToast();
  if (res.ok) notify(`Статус накладної ${id} змінено на "${STATUS_LABELS[status]}"`);
  else notifyError(data.error || 'Помилка зміни статусу');
}

async function cancelInvoice({ id, type }) {
  const confirmed = await useConfirm().confirm({
    title: `Скасувати накладну ${id}?`,
    message: `${cancelWarning(type)}. Цю дію не можна відмінити`,
    actionLabel: 'Скасувати накладну',
  });
  if (confirmed) await updateStatus(id, 'cancelled');
}

export const useInvoices = () => ({
  invoices,
  invoicesLoading: invoicesRequest.loading,
  typeFilter,
  searchQuery,
  selectedInvoice,
  fetchInvoices,
  searchInvoices,
  updateStatus,
  cancelInvoice,
});
