import { apiFetch } from '../infrastructure/api.js';
import { loadAllData } from './useAppData.js';
import { useCart } from './useCart.js';
import { useInvoices } from './useInvoices.js';
import { useToast } from './useToast.js';
import { useWarehouse } from './useWarehouse.js';

async function restoreBackup(fileName) {
  if (!window.confirm(`Відновити базу з ${fileName}? Усі поточні дані буде замінено`)) return;
  const { notify } = useToast();
  const res = await apiFetch(`/admin/backups/${encodeURIComponent(fileName)}/restore`, { method: 'POST' });
  const data = await res.json();
  if (!res.ok) {
    notify(data.error || 'Не вдалося відновити бекап');
    return;
  }
  useCart().cart.value = [];
  useInvoices().selectedInvoice.value = null;
  useWarehouse().uploadTargetProductId.value = '';
  await loadAllData();
  notify('Базу даних відновлено з резервної копії');
}

export const useRestoreBackup = () => ({ restoreBackup });
