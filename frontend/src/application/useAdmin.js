import { ref, watch } from 'vue';
import { apiFetch } from '../infrastructure/api.js';
import { downloadBlob } from '../infrastructure/download.js';
import { useCatalog } from './useCatalog.js';
import { useToast } from './useToast.js';

const systemStats = ref(null);
const users = ref([]);
const backups = ref([]);
const { lowStockThreshold } = useCatalog();
const thresholdInput = ref(lowStockThreshold.value);

watch(lowStockThreshold, (value) => {
  thresholdInput.value = value;
});

async function fetchAdminData() {
  const [sysRes, usrRes, bkpRes] = await Promise.all([
    apiFetch('/admin/system'),
    apiFetch('/admin/users'),
    apiFetch('/admin/backups'),
  ]);
  if (sysRes.ok) systemStats.value = await sysRes.json();
  if (usrRes.ok) users.value = await usrRes.json();
  if (bkpRes.ok) backups.value = await bkpRes.json();
}

async function saveThreshold() {
  const { notify } = useToast();
  const res = await apiFetch('/admin/warehouse-config', {
    method: 'PATCH',
    body: { lowStockThreshold: Number(thresholdInput.value) },
  });
  const data = await res.json();
  if (!res.ok) {
    notify(data.error || 'Помилка збереження порогу');
    return;
  }
  lowStockThreshold.value = Number(data.lowStockThreshold);
  await fetchAdminData();
  notify(`Поріг низьких залишків оновлено: ${lowStockThreshold.value} шт.`);
}

async function createBackup() {
  const res = await apiFetch('/admin/backups', { method: 'POST' });
  if (res.ok) {
    await fetchAdminData();
    useToast().notify('Резервну копію бази даних створено');
  }
}

async function downloadBackup(fileName) {
  const res = await apiFetch(`/admin/backups/${encodeURIComponent(fileName)}`);
  if (!res.ok) {
    useToast().notify('Не вдалося завантажити бекап');
    return;
  }
  downloadBlob(await res.blob(), fileName);
}

export const useAdmin = () => ({
  systemStats,
  users,
  backups,
  thresholdInput,
  fetchAdminData,
  saveThreshold,
  createBackup,
  downloadBackup,
});
