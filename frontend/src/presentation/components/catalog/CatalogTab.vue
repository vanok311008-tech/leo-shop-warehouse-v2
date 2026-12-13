<script setup>
import { useCatalog } from '../../../application/useCatalog.js';
import ui from '../../../styles/controls.module.scss';
import CatalogSidebar from './CatalogSidebar.vue';
import ProductCard from './ProductCard.vue';
import styles from './CatalogTab.module.scss';

const { products, searchQuery, fetchProducts, resetFilters } = useCatalog();
</script>

<template>
  <div :class="styles.layout">
    <CatalogSidebar />

    <section>
      <div :class="ui.toolbar">
        <input
          v-model="searchQuery"
          :class="[ui.input, styles.search]"
          placeholder="Пошук за назвою, кодом SKU або штрих-кодом..."
          @input="fetchProducts"
        />
        <button :class="[ui.btn, ui.outline]" @click="resetFilters">Скинути фільтри</button>
      </div>

      <div :class="styles.grid">
        <ProductCard v-for="product in products" :key="product.id" :product="product" />
      </div>
    </section>
  </div>
</template>
