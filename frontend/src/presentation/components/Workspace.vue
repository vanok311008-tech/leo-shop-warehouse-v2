<script setup>
import { useSession } from '../../application/useSession.js';
import AlertBanners from './AlertBanners.vue';
import AppTopbar from './AppTopbar.vue';
import ConfirmDialog from './ConfirmDialog.vue';
import AdminTab from './admin/AdminTab.vue';
import CartTab from './cart/CartTab.vue';
import CatalogTab from './catalog/CatalogTab.vue';
import InvoicesTab from './invoices/InvoicesTab.vue';
import TrackingTab from './tracking/TrackingTab.vue';
import WarehouseTab from './warehouse/WarehouseTab.vue';
import styles from './Workspace.module.scss';

const { activeTab } = useSession();
const tabs = {
  catalog: CatalogTab,
  cart: CartTab,
  invoices: InvoicesTab,
  warehouse: WarehouseTab,
  admin: AdminTab,
  tracking: TrackingTab,
};
</script>

<template>
  <div>
    <AppTopbar />
    <main :class="styles.container">
      <AlertBanners />
      <component :is="tabs[activeTab]" />
    </main>
    <ConfirmDialog />
  </div>
</template>
