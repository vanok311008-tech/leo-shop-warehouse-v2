<script setup>
import { useCatalog } from '../../../application/useCatalog.js';
import { useWarehouse } from '../../../application/useWarehouse.js';
import ui from '../../../styles/controls.module.scss';
import ProductPicker from './ProductPicker.vue';

const { stockProducts } = useCatalog();
const { incomingForm, submitIncoming, incomingPending } = useWarehouse();
</script>

<template>
  <div :class="ui.panel">
    <div :class="ui.panelTitle">Оформити прихідну накладну (поставка)</div>
    <form @submit.prevent="submitIncoming">
      <div :class="ui.formGroup">
        <label for="incoming-supplier">Постачальник</label>
        <input id="incoming-supplier" v-model="incomingForm.counterparty" :class="ui.input" required />
      </div>
      <div :class="ui.formGroup">
        <label for="incoming-product">Товар</label>
        <ProductPicker
          id="incoming-product"
          v-model="incomingForm.productId"
          :products="stockProducts"
          :describe="(p) => `зараз: ${p.stock} шт.`"
        />
      </div>
      <div :class="ui.formGroup">
        <label for="incoming-qty">Кількість одиниць у поставці</label>
        <input id="incoming-qty" v-model.number="incomingForm.qty" type="number" min="1" :class="ui.input" required />
      </div>
      <div :class="ui.formGroup">
        <label for="incoming-price">Закупівельна ціна (грн)</label>
        <input
          id="incoming-price"
          v-model="incomingForm.price"
          type="number"
          step="0.01"
          min="0.01"
          :class="ui.input"
          required
        />
      </div>
      <button type="submit" :class="[ui.btn, ui.green]" :disabled="incomingPending">Провести прихід на склад</button>
    </form>
  </div>
</template>
