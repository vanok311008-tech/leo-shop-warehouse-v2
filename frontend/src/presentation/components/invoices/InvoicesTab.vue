<script setup>
import { useInvoices } from '../../../application/useInvoices.js';
import { useSession } from '../../../application/useSession.js';
import ui from '../../../styles/controls.module.scss';
import InvoiceModal from './InvoiceModal.vue';
import InvoiceRow from './InvoiceRow.vue';
import styles from './InvoicesTab.module.scss';

const { isStaff } = useSession();
const { invoices, invoicesLoading, typeFilter, searchQuery, selectedInvoice, fetchInvoices, searchInvoices } =
  useInvoices();
</script>

<template>
  <div :class="ui.panel">
    <div :class="ui.panelTitle">
      <span>Журнал складських накладних (Прихід / Розхід)</span>
      <button :class="[ui.btn, ui.outline, ui.sm]" :disabled="invoicesLoading" @click="fetchInvoices">Оновити</button>
    </div>

    <div :class="[ui.toolbar, styles.filters]">
      <select v-model="typeFilter" :class="[ui.select, styles.type]" aria-label="Тип накладної" @change="fetchInvoices">
        <option value="">Усі типи накладних</option>
        <option value="incoming">Прихідні (+)</option>
        <option value="outgoing">Видаткові (-)</option>
      </select>
      <input
        v-model="searchQuery"
        type="search"
        :class="[ui.input, styles.search]"
        placeholder="Пошук за № накладної або контрагентом..."
        aria-label="Пошук накладних"
        @input="searchInvoices"
      />
    </div>

    <div :class="ui.tableWrap" :aria-busy="invoicesLoading">
      <table :class="ui.table">
        <thead>
          <tr>
            <th>№ Накладної</th>
            <th>Тип</th>
            <th>Контрагент / Клієнт</th>
            <th>Позиції</th>
            <th>Сума</th>
            <th>Статус</th>
            <th>Деталі</th>
            <th v-if="isStaff">Керування</th>
          </tr>
        </thead>
        <tbody>
          <InvoiceRow v-for="invoice in invoices" :key="invoice.id" :invoice="invoice" />
        </tbody>
      </table>
    </div>

    <p v-if="!invoices.length" :class="styles.state" role="status">
      {{ invoicesLoading ? 'Завантаження накладних...' : 'Накладних не знайдено' }}
    </p>

    <InvoiceModal v-if="selectedInvoice" :invoice="selectedInvoice" @close="selectedInvoice = null" />
  </div>
</template>
