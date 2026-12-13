<script setup>
import { invoiceTypeLabel } from '../../../domain/labels.js';
import ui from '../../../styles/controls.module.scss';
import styles from './InvoiceModal.module.scss';

defineProps({ invoice: { type: Object, required: true } });
defineEmits(['close']);
</script>

<template>
  <div :class="styles.backdrop" @click.self="$emit('close')">
    <div :class="[ui.panel, styles.dialog]">
      <div :class="ui.panelTitle">
        <span>Накладна {{ invoice.id }} - Деталі</span>
        <button :class="[ui.btn, ui.outline, ui.sm]" @click="$emit('close')">Закрити</button>
      </div>
      <p :class="styles.info">
        <strong>Тип:</strong> {{ invoiceTypeLabel(invoice.type) }} |
        <strong>Контрагент:</strong> {{ invoice.counterparty }} |
        <strong>Статус:</strong> {{ invoice.status }}
      </p>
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
      <div :class="styles.total">
        Разом по накладній: <strong>{{ Number(invoice.total).toFixed(2) }} грн</strong>
      </div>
    </div>
  </div>
</template>
