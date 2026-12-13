<script setup>
import { useCart } from '../../../application/useCart.js';
import { useCatalog } from '../../../application/useCatalog.js';
import { BADGE_LABELS } from '../../../domain/labels.js';
import { salePrice, stockLevel } from '../../../domain/product.js';
import ui from '../../../styles/controls.module.scss';
import styles from './ProductCard.module.scss';

defineProps({ product: { type: Object, required: true } });

const { activeImageIdx, lowStockThreshold } = useCatalog();
const { addToCart } = useCart();
</script>

<template>
  <article :class="styles.card">
    <div>
      <span v-if="BADGE_LABELS[product.badge]" :class="[styles.badge, styles[product.badge]]">
        {{ BADGE_LABELS[product.badge] }}
      </span>

      <div :class="styles.imageWrap">
        <img
          loading="lazy"
          :src="product.images[activeImageIdx[product.id] || 0] || 'https://placehold.co/400x400?text=No+Photo'"
          :alt="product.name"
        />
      </div>

      <div v-if="product.images.length > 1" :class="styles.thumbs">
        <img
          v-for="(imgUrl, idx) in product.images"
          :key="idx"
          loading="lazy"
          :src="imgUrl"
          :class="{ [styles.active]: (activeImageIdx[product.id] || 0) === idx }"
          @click="activeImageIdx[product.id] = idx"
        />
      </div>

      <div :class="styles.meta">
        <span>Код: {{ product.sku }}</span>
        <span>ШК: {{ product.barcode }}</span>
      </div>

      <h3 :class="styles.title">{{ product.name }}</h3>
    </div>

    <div>
      <div :class="styles.prices">
        <span :class="styles.price">{{ salePrice(product) }} грн</span>
        <span v-if="product.partnerPrice !== undefined" :class="styles.oldPrice">{{ product.price }} грн</span>
        <span v-else-if="product.oldPrice" :class="styles.oldPrice">{{ product.oldPrice }} грн</span>
      </div>
      <div v-if="product.partnerPrice !== undefined" :class="styles.partnerNote">Партнерська ціна</div>

      <div :class="[styles.stock, styles[stockLevel(product.stock, lowStockThreshold)]]">
        {{ product.stock > 0 ? `В наявності на складі: ${product.stock} шт.` : 'Немає в наявності' }}
      </div>

      <button :class="[ui.btn, ui.green, styles.add]" :disabled="product.stock <= 0" @click="addToCart(product)">
        {{ product.stock > 0 ? 'Додати до замовлення' : 'Очікується поставка' }}
      </button>
    </div>
  </article>
</template>
