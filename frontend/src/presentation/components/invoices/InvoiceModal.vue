<script setup>
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle,
} from 'reka-ui';
import { invoiceTypeLabel, STATUS_LABELS } from '../../../domain/labels.js';
import ui from '../../../styles/controls.module.scss';
import styles from './InvoiceModal.module.scss';

defineProps({ invoice: { type: Object, required: true } });
const emit = defineEmits(['close']);
</script>

<template>
  <DialogRoot :open="true" @update:open="(open) => open || emit('close')">
    <DialogPortal>
      <DialogOverlay :class="styles.backdrop">
        <DialogContent :class="[ui.panel, styles.dialog]">
          <div :class="ui.panelTitle">
            <DialogTitle :class="styles.title">Накладна {{ invoice.id }} - Деталі</DialogTitle>
            <DialogClose :class="[ui.btn, ui.outline, ui.sm]">Закрити</DialogClose>
          </div>
          <DialogDescription :class="styles.info">
            <strong>Тип:</strong> {{ invoiceTypeLabel(invoice.type) }} |
            <strong>Контрагент:</strong> {{ invoice.counterparty }} |
            <strong>Статус:</strong> {{ STATUS_LABELS[invoice.status] }}
          </DialogDescription>
          <div :class="ui.tableWrap">
            <table :class="ui.table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Товар</th>
                  <th>Ціна</th>
                  <th>К-сть</th>
                  <th>Сума</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(it, idx) in invoice.items" :key="idx">
                  <td>{{ it.sku }}</td>
                  <td>{{ it.productName }}</td>
                  <td>{{ Number(it.price).toFixed(2) }} грн</td>
                  <td>{{ it.qty }} шт.</td>
                  <td><strong>{{ (Number(it.price) * Number(it.qty)).toFixed(2) }} грн</strong></td>
                </tr>
              </tbody>
            </table>
          </div>
          <div :class="styles.total">
            Разом по накладній: <strong>{{ Number(invoice.total).toFixed(2) }} грн</strong>
          </div>
        </DialogContent>
      </DialogOverlay>
    </DialogPortal>
  </DialogRoot>
</template>
