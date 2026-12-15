<script setup>
import { useCatalog } from '../../../application/useCatalog.js';
import { BADGE_LABELS } from '../../../domain/labels.js';
import styles from './CatalogSidebar.module.scss';

const { categories, selectedCategory, selectedBadge, selectCategory, selectBadge } = useCatalog();
</script>

<template>
  <aside :class="styles.sidebar">
    <div :class="styles.title">Категорії Leo Shop</div>
    <div :class="styles.group">
      <button :class="[styles.item, { [styles.active]: selectedCategory === '' }]" @click="selectCategory('')">
        Усі товари складу
      </button>
      <button
        v-for="cat in categories"
        :key="cat.id"
        :class="[styles.item, { [styles.active]: selectedCategory === cat.id }]"
        @click="selectCategory(cat.id)"
      >
        {{ cat.name }}
      </button>
    </div>

    <div :class="[styles.title, styles.spaced]">Фільтр за мітками</div>
    <div :class="styles.group">
      <button :class="[styles.item, { [styles.active]: selectedBadge === '' }]" @click="selectBadge('')">
        Усі мітки
      </button>
      <button
        v-for="(label, badge) in BADGE_LABELS"
        :key="badge"
        :class="[styles.item, { [styles.active]: selectedBadge === badge }]"
        @click="selectBadge(badge)"
      >
        {{ label }}
      </button>
    </div>
  </aside>
</template>
