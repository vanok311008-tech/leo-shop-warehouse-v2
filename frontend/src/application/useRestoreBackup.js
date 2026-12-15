import { apiFetch } from '../infrastructure/api.js';
import { loadAllData } from './useAppData.js';
import { useCart } from './useCart.js';
import { useConfirm } from './useConfirm.js';
import { useInvoices } from './useInvoices.js';
import { useToast } from './useToast.js';
import { useWarehouse } from './useWarehouse.js';

async function restoreBackup(fileName) {
  const confirmed = await useConfirm().confirm({
    title: 'Відновити базу даних?',
    message: `Усі поточні дані буде замінено копією ${fileName}`,
    actionLabel: 'Відновити',
  });
  if (!confirmed) return;
  const { notify, notifyError } = useToast();
  const res = await apiFetch(`/admin/backups/${encodeURIComponent(fileName)}/restore`, { method: 'POST' });
  const data = await res.json();
  if (!res.ok) {
    notifyError(data.error || 'Не вдалося відновити бекап');
    return;
  }
  useCart().cart.value = [];
  useInvoices().selectedInvoice.value = null;
  useWarehouse().uploadTargetProductId.value = '';
  useWarehouse().incomingForm.productId = '';
  await loadAllData();
  notify('Базу даних відновлено з резервної копії');
}

export const useRestoreBackup = () => ({ restoreBackup });
