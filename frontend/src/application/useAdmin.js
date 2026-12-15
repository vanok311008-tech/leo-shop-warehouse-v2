import { ref, watch } from 'vue';
import { apiFetch } from '../infrastructure/api.js';
import { downloadBlob } from '../infrastructure/download.js';
import { notifyFailure } from './notifyFailure.js';
import { singleFlight } from './singleFlight.js';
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

  const failed = [sysRes, usrRes, bkpRes].find((res) => !res.ok);
  if (failed) await notifyFailure(failed, 'Не вдалося завантажити дані адміністрування');
}

async function saveThreshold() {
  const { notify, notifyError } = useToast();
  const res = await apiFetch('/admin/warehouse-config', {
    method: 'PATCH',
    body: { lowStockThreshold: Number(thresholdInput.value) },
  });
  const data = await res.json();
  if (!res.ok) {
    notifyError(data.error || 'Помилка збереження порогу');
    return;
  }
  lowStockThreshold.value = Number(data.lowStockThreshold);
  await fetchAdminData();
  notify(`Поріг низьких залишків оновлено: ${lowStockThreshold.value} шт.`);
}

async function createBackup() {
  const res = await apiFetch('/admin/backups', { method: 'POST' });
  if (!res.ok) return notifyFailure(res, 'Не вдалося створити резервну копію');
  await fetchAdminData();
  useToast().notify('Резервну копію бази даних створено');
}

async function downloadBackup(fileName) {
  const res = await apiFetch(`/admin/backups/${encodeURIComponent(fileName)}`);
  if (!res.ok) return notifyFailure(res, 'Не вдалося завантажити бекап');
  downloadBlob(await res.blob(), fileName);
}

const backup = singleFlight(createBackup);

export const useAdmin = () => ({
  systemStats,
  users,
  backups,
  thresholdInput,
  fetchAdminData,
  saveThreshold,
  createBackup: backup.run,
  backupPending: backup.pending,
  downloadBackup,
});
