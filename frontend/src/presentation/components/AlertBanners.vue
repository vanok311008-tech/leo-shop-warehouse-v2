<script setup>
import { useCatalog } from '../../application/useCatalog.js';
import { useMessages } from '../../application/useMessages.js';
import { useSession } from '../../application/useSession.js';
import ui from '../../styles/controls.module.scss';
import styles from './AlertBanners.module.scss';

const { currentUser, isStaff } = useSession();
const { messages } = useMessages();
const { lowStockProducts, lowStockThreshold } = useCatalog();
</script>

<template>
  <div v-if="currentUser && messages.length" :class="[ui.panel, styles.message]">
    <strong>Сповіщення від адміністратора:</strong>
    {{ messages[0].text }}
  </div>

  <div v-if="isStaff && lowStockProducts.length" :class="[ui.panel, styles.lowStock]">
    <strong>Критичні залишки (≤ {{ lowStockThreshold }} шт.):</strong>
    {{ lowStockProducts.slice(0, 5).map((p) => `${p.name} (${p.stock} шт.)`).join(', ') }}
    <span v-if="lowStockProducts.length > 5">та ще {{ lowStockProducts.length - 5 }}</span>
  </div>
</template>
