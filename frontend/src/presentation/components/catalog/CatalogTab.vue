<script setup>
import { useCatalog } from '../../../application/useCatalog.js';
import ui from '../../../styles/controls.module.scss';
import CatalogSidebar from './CatalogSidebar.vue';
import ProductCard from './ProductCard.vue';
import styles from './CatalogTab.module.scss';

const { products, catalogLoading, searchQuery, searchProducts, resetFilters } = useCatalog();
</script>

<template>
  <div :class="styles.layout">
    <CatalogSidebar />

    <section :aria-busy="catalogLoading">
      <div :class="ui.toolbar">
        <input
          v-model="searchQuery"
          type="search"
          :class="[ui.input, styles.search]"
          placeholder="Пошук за назвою, кодом SKU або штрих-кодом..."
          aria-label="Пошук товарів"
          @input="searchProducts"
        />
        <button :class="[ui.btn, ui.outline]" @click="resetFilters">Скинути фільтри</button>
      </div>

      <div v-if="products.length" :class="styles.grid">
        <ProductCard v-for="product in products" :key="product.id" :product="product" />
      </div>
      <p v-else-if="catalogLoading" :class="styles.state" role="status">Завантаження товарів...</p>
      <p v-else :class="styles.state" role="status">
        За цими фільтрами нічого не знайдено. Спробуйте інший запит або скиньте фільтри
      </p>
    </section>
  </div>
</template>
