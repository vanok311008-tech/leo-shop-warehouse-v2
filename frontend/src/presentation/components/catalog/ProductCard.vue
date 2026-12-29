<script setup>
import { computed } from 'vue';
import { Minus, Plus } from '@lucide/vue';
import { useCart } from '../../../application/useCart.js';
import { useCatalog } from '../../../application/useCatalog.js';
import { useSession } from '../../../application/useSession.js';
import { BADGE_LABELS } from '../../../domain/labels.js';
import { salePrice, stockLevel } from '../../../domain/product.js';
import ui from '../../../styles/controls.module.scss';
import styles from './ProductCard.module.scss';

const props = defineProps({ product: { type: Object, required: true } });

const { activeImageIdx, lowStockThreshold, changeBadge } = useCatalog();
const { isStaff } = useSession();
const { findInCart, addToCart, changeQty } = useCart();

const inCart = computed(() => findInCart(props.product.id));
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
        <button
          v-for="(imgUrl, idx) in product.images"
          :key="idx"
          type="button"
          :class="[styles.thumb, { [styles.active]: (activeImageIdx[product.id] || 0) === idx }]"
          :aria-label="`Фото ${idx + 1}: ${product.name}`"
          :aria-pressed="(activeImageIdx[product.id] || 0) === idx"
          @click="activeImageIdx[product.id] = idx"
        >
          <img loading="lazy" :src="imgUrl" alt="" />
        </button>
      </div>

      <div :class="styles.meta">
        <span>Код: {{ product.sku }}</span>
        <span>ШК: {{ product.barcode }}</span>
      </div>

      <h3 :class="styles.title">{{ product.name }}</h3>

      <select
        v-if="isStaff"
        :value="product.badge"
        :class="[ui.select, styles.badgeSelect]"
        :aria-label="`Мітка товару: ${product.name}`"
        @change="changeBadge(product.id, $event.target.value)"
      >
        <option value="none">Без мітки</option>
        <option v-for="(label, badge) in BADGE_LABELS" :key="badge" :value="badge">{{ label }}</option>
      </select>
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

      <div v-if="inCart" :class="styles.stepper">
        <button
          type="button"
          :class="[ui.btn, ui.outline]"
          :aria-label="`Зменшити кількість: ${product.name}`"
          @click="changeQty(product.id, -1)"
        >
          <Minus :size="16" />
        </button>
        <span :class="styles.qty">У кошику: {{ inCart.qty }}</span>
        <button
          type="button"
          :class="[ui.btn, ui.outline]"
          :aria-label="`Збільшити кількість: ${product.name}`"
          :disabled="inCart.qty >= inCart.max"
          @click="changeQty(product.id, 1)"
        >
          <Plus :size="16" />
        </button>
      </div>
      <button
        v-else
        :class="[ui.btn, ui.green, styles.add]"
        :disabled="product.stock <= 0"
        @click="addToCart(product)"
      >
        {{ product.stock > 0 ? 'Додати до замовлення' : 'Очікується поставка' }}
      </button>
    </div>
  </article>
</template>
