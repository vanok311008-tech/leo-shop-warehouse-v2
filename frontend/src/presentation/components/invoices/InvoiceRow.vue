<script setup>
import { computed } from 'vue';
import { useInvoices } from '../../../application/useInvoices.js';
import { useSession } from '../../../application/useSession.js';
import { invoiceTypeLabel, STATUS_ACTIONS, STATUS_LABELS } from '../../../domain/labels.js';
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
    <td><StatusBadge :status="invoice.status" :label="STATUS_LABELS[invoice.status]" /></td>
    <td>
      <button :class="[ui.btn, ui.outline, ui.sm]" @click="selectedInvoice = invoice">Детально</button>
    </td>
    <td v-if="isStaff">
      <div :class="styles.actions">
        <button
          v-if="forwardStatus"
          type="button"
          :class="[ui.btn, ui.outline, ui.sm]"
          @click="updateStatus(invoice.id, forwardStatus)"
        >
          {{ STATUS_ACTIONS[forwardStatus] }}
        </button>
        <button
          v-if="invoice.nextStatuses.includes('cancelled')"
          type="button"
          :class="[ui.btn, ui.danger, ui.sm]"
          @click="cancelInvoice(invoice.id)"
        >
          Скасувати
        </button>
      </div>
    </td>
  </tr>
</template>
