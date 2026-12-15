import { useAdmin } from './useAdmin.js';
import { useCatalog } from './useCatalog.js';
import { useInvoices } from './useInvoices.js';
import { useMessages } from './useMessages.js';
import { usePartnerDiscounts } from './usePartnerDiscounts.js';
import { useSession } from './useSession.js';

export async function loadAllData() {
  const { fetchConfig, fetchCategories, refreshProducts } = useCatalog();
  await Promise.all([fetchConfig(), fetchCategories(), refreshProducts(), useInvoices().fetchInvoices()]);

  const { currentUser, isAdmin } = useSession();
  if (!currentUser.value) return;
  await useMessages().fetchMessages();
  if (isAdmin.value) {
    await Promise.all([useAdmin().fetchAdminData(), usePartnerDiscounts().fetchDiscounts()]);
  }
}
