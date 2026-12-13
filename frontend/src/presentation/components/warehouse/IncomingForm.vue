<script setup>
import { useCatalog } from '../../../application/useCatalog.js';
import { useWarehouse } from '../../../application/useWarehouse.js';
import ui from '../../../styles/controls.module.scss';

const { products } = useCatalog();
const { incomingForm, submitIncoming } = useWarehouse();
</script>

<template>
  <div :class="ui.panel">
    <div :class="ui.panelTitle">Оформити прихідну накладну (поставка)</div>
    <form @submit.prevent="submitIncoming">
      <div :class="ui.formGroup">
        <label>Постачальник</label>
        <input v-model="incomingForm.counterparty" :class="ui.input" required />
      </div>
      <div :class="ui.formGroup">
        <label>Товар</label>
        <select v-model="incomingForm.productId" :class="ui.select">
          <option v-for="p in products" :key="p.id" :value="p.id">
            [{{ p.sku }}] {{ p.name }} (зараз: {{ p.stock }} шт.)
          </option>
        </select>
      </div>
      <div :class="ui.formGroup">
        <label>Кількість одиниць у поставці</label>
        <input v-model.number="incomingForm.qty" type="number" min="1" :class="ui.input" required />
      </div>
      <div :class="ui.formGroup">
        <label>Закупівельна ціна (грн)</label>
        <input v-model="incomingForm.price" type="number" step="0.01" min="0.01" :class="ui.input" required />
      </div>
      <button type="submit" :class="[ui.btn, ui.green]">Провести прихід на склад</button>
    </form>
  </div>
</template>
