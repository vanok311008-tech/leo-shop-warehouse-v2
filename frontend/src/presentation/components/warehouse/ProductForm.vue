<script setup>
import { useCatalog } from '../../../application/useCatalog.js';
import { useWarehouse } from '../../../application/useWarehouse.js';
import { BADGE_LABELS } from '../../../domain/labels.js';
import ui from '../../../styles/controls.module.scss';
import PhotoDropzone from './PhotoDropzone.vue';

const { categories } = useCatalog();
const { newProduct, newProductPhotos, createProduct, productPending } = useWarehouse();
</script>

<template>
  <div :class="ui.panel">
    <div :class="ui.panelTitle">Додати новий товар на склад</div>
    <form @submit.prevent="createProduct">
      <div :class="[ui.grid2, ui.tight]">
        <div :class="ui.formGroup">
          <label for="product-sku">Артикул (SKU)</label>
          <input id="product-sku" v-model="newProduct.sku" :class="ui.input" placeholder="Напр. 904512" required />
        </div>
        <div :class="ui.formGroup">
          <label for="product-barcode">Штрих-код (EAN)</label>
          <input id="product-barcode" v-model="newProduct.barcode" :class="ui.input" placeholder="482000..." required />
        </div>
      </div>

      <div :class="ui.formGroup">
        <label for="product-name">Назва товару</label>
        <input id="product-name" v-model="newProduct.name" :class="ui.input" placeholder="Напр. Термос Leo 1.0L" required />
      </div>

      <div :class="[ui.grid2, ui.tight]">
        <div :class="ui.formGroup">
          <label for="product-category">Категорія</label>
          <select id="product-category" v-model="newProduct.categoryId" :class="ui.select">
            <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}</option>
          </select>
        </div>
        <div :class="ui.formGroup">
          <label for="product-badge">Маркетингова мітка</label>
          <select id="product-badge" v-model="newProduct.badge" :class="ui.select">
            <option value="none">Без мітки</option>
            <option v-for="(label, badge) in BADGE_LABELS" :key="badge" :value="badge">{{ label }}</option>
          </select>
        </div>
      </div>

      <div :class="[ui.grid2, ui.tight]">
        <div :class="ui.formGroup">
          <label for="product-price">Актуальна ціна (грн)</label>
          <input id="product-price" v-model="newProduct.price" type="number" step="0.01" min="0" :class="ui.input" required />
        </div>
        <div :class="ui.formGroup">
          <label for="product-old-price">Стара ціна (для знижки)</label>
          <input id="product-old-price" v-model="newProduct.oldPrice" type="number" step="0.01" min="0" :class="ui.input" />
        </div>
      </div>

      <div :class="ui.formGroup">
        <label for="product-stock">Початковий залишок на складі (шт.)</label>
        <input id="product-stock" v-model.number="newProduct.stock" type="number" min="0" :class="ui.input" required />
      </div>

      <PhotoDropzone v-model="newProductPhotos" />

      <button type="submit":class="[ui.btn, ui.green]" :disabled="productPending">Зберегти картку товару</button>
    </form>
  </div>
</template>
