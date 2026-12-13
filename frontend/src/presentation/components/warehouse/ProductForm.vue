<script setup>
import { useCatalog } from '../../../application/useCatalog.js';
import { useWarehouse } from '../../../application/useWarehouse.js';
import { BADGE_LABELS } from '../../../domain/labels.js';
import ui from '../../../styles/controls.module.scss';

const { categories } = useCatalog();
const { newProduct, createProduct } = useWarehouse();
</script>

<template>
  <div :class="ui.panel">
    <div :class="ui.panelTitle">Додати новий товар на склад</div>
    <form @submit.prevent="createProduct">
      <div :class="[ui.grid2, ui.tight]">
        <div :class="ui.formGroup">
          <label>Артикул (SKU)</label>
          <input v-model="newProduct.sku" :class="ui.input" placeholder="Напр. 904512" required />
        </div>
        <div :class="ui.formGroup">
          <label>Штрих-код (EAN)</label>
          <input v-model="newProduct.barcode" :class="ui.input" placeholder="482000..." required />
        </div>
      </div>

      <div :class="ui.formGroup">
        <label>Назва товару</label>
        <input v-model="newProduct.name" :class="ui.input" placeholder="Напр. Термос Leo 1.0L" required />
      </div>

      <div :class="[ui.grid2, ui.tight]">
        <div :class="ui.formGroup">
          <label>Категорія</label>
          <select v-model="newProduct.categoryId" :class="ui.select">
            <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}</option>
          </select>
        </div>
        <div :class="ui.formGroup">
          <label>Маркетингова мітка</label>
          <select v-model="newProduct.badge" :class="ui.select">
            <option value="none">Без мітки</option>
            <option v-for="(label, badge) in BADGE_LABELS" :key="badge" :value="badge">{{ label }}</option>
          </select>
        </div>
      </div>

      <div :class="[ui.grid2, ui.tight]">
        <div :class="ui.formGroup">
          <label>Актуальна ціна (грн)</label>
          <input v-model="newProduct.price" type="number" step="0.01" min="0" :class="ui.input" required />
        </div>
        <div :class="ui.formGroup">
          <label>Стара ціна (для знижки)</label>
          <input v-model="newProduct.oldPrice" type="number" step="0.01" min="0" :class="ui.input" />
        </div>
      </div>

      <div :class="ui.formGroup">
        <label>Початковий залишок на складі (шт.)</label>
        <input v-model.number="newProduct.stock" type="number" min="0" :class="ui.input" required />
      </div>

      <button type="submit" :class="[ui.btn, ui.green]">Зберегти картку товару</button>
    </form>
  </div>
</template>
