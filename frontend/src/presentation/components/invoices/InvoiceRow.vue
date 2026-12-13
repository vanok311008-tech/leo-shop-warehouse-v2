<script setup>
import { computed } from 'vue';
import { ArrowRight, X } from '@lucide/vue';
import { useInvoices } from '../../../application/useInvoices.js';
import { useSession } from '../../../application/useSession.js';
import { invoiceTypeLabel } from '../../../domain/labels.js';
import ui from '../../../styles/controls.module.scss';
import StatusBadge from '../StatusBadge.vue';
import styles from './InvoiceRow.module.scss';

const props = defineProps({ invoice: { type: Object, required: true } });

const { isStaff } = useSession();
const { selectedInvoice, updateStatus, cancelInvoice } = useInvoices();

const forwardStatus = computed(() => props.invoice.nextStatuses.find((status) => status !== 'cancelled'));
</script>

<template>
  <tr>
    <td :class="styles.number"><strong>{{ invoice.id }}</strong></td>
    <td>{{ invoiceTypeLabel(invoice.type) }}</td>
    <td>{{ invoice.counterparty }}</td>
    <td>
      <div v-for="(it, idx) in invoice.items" :key="idx">{{ it.productName }} × {{ it.qty }} шт.</div>
    </td>
    <td><strong>{{ invoice.total.toFixed(2) }} грн</strong></td>
    <td><StatusBadge :status="invoice.status" :label="invoice.status" /></td>
    <td>
      <button :class="[ui.btn, ui.outline, ui.sm]" @click="selectedInvoice = invoice">Детально</button>
    </td>
    <td v-if="isStaff">
      <div :class="styles.actions">
        <button
          v-if="forwardStatus"
          type="button"
          :class="[ui.btn, ui.outline, ui.sm]"
          :title="`Наступний статус: ${forwardStatus}`"
          :aria-label="`Наступний статус: ${forwardStatus}`"
          @click="updateStatus(invoice.id, forwardStatus)"
        >
          <ArrowRight :size="16" />
        </button>
        <button
          v-if="invoice.nextStatuses.includes('cancelled')"
          type="button"
          :class="[ui.btn, ui.danger, ui.sm]"
          title="Скасувати замовлення"
          aria-label="Скасувати замовлення"
          @click="cancelInvoice(invoice.id)"
        >
          <X :size="16" />
        </button>
      </div>
    </td>
  </tr>
</template>
