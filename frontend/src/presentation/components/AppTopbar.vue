<script setup>
import { computed } from 'vue';
import { useCart } from '../../application/useCart.js';
import { useInvoices } from '../../application/useInvoices.js';
import { useSession } from '../../application/useSession.js';
import { canOpenTab } from '../../domain/tabs.js';
import ui from '../../styles/controls.module.scss';
import styles from './AppTopbar.module.scss';

const { currentUser, activeTab, roleLabel, logout } = useSession();
const { cart } = useCart();
const { invoices } = useInvoices();

const tabs = computed(() =>
  [
    { id: 'catalog', label: 'Каталог товарів' },
    { id: 'cart', label: `Кошик / Замовлення (${cart.value.length})` },
    { id: 'tracking', label: 'Відстежити замовлення' },
    { id: 'invoices', label: `Накладні (${invoices.value.length})` },
    { id: 'warehouse', label: 'Прихід та товари' },
    { id: 'admin', label: 'Адміністрування' },
  ].filter((tab) => canOpenTab(tab.id, currentUser.value))
);
</script>

<template>
  <header :class="styles.topbar">
    <div :class="styles.inner">
      <div :class="styles.brand">
        <span>LEO SHOP</span>
        <span :class="styles.tag">WMS Склад</span>
      </div>

      <nav :class="styles.nav">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          type="button"
          :class="[styles.tab, { [styles.active]: activeTab === tab.id }]"
          :aria-current="activeTab === tab.id ? 'page' : undefined"
          @click="activeTab = tab.id"
        >
          {{ tab.label }}
        </button>
      </nav>

      <div :class="styles.user">
        <span :class="[ui.rolePill, currentUser && ui[currentUser.role]]">{{ roleLabel }}</span>
        <span v-if="currentUser" :class="styles.name"><strong>{{ currentUser.name }}</strong></span>
        <button :class="[ui.btn, ui.outline, ui.sm]" @click="logout">
          {{ currentUser ? 'Вийти' : 'Змінити роль' }}
        </button>
      </div>
    </div>
  </header>
</template>
