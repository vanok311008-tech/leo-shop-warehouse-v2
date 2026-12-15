<script setup>
import { computed, ref } from 'vue';
import { ChevronDown } from '@lucide/vue';
import {
  ComboboxAnchor,
  ComboboxContent,
  ComboboxInput,
  ComboboxItem,
  ComboboxPortal,
  ComboboxRoot,
  ComboboxTrigger,
  ComboboxViewport,
} from 'reka-ui';
import { matchesProduct } from '../../../domain/product.js';
import ui from '../../../styles/controls.module.scss';
import styles from './ProductPicker.module.scss';

const props = defineProps({
  id: { type: String, required: true },
  products: { type: Array, required: true },
  describe: { type: Function, required: true },
});
const selectedId = defineModel({ type: [Number, String], required: true });

const term = ref('');

const labelOf = (id) => {
  const product = props.products.find((p) => p.id === id);
  return product ? `[${product.sku}] ${product.name}` : '';
};

// The input shows the selected product, which must not narrow the list
const found = computed(() =>
  term.value === labelOf(selectedId.value)
    ? props.products
    : props.products.filter((p) => matchesProduct(p, term.value))
);
</script>

<template>
  <ComboboxRoot v-model="selectedId" ignore-filter open-on-click>
    <ComboboxAnchor :class="styles.anchor">
      <ComboboxInput
        :id="id"
        v-model="term"
        :class="[ui.input, styles.input]"
        :display-value="labelOf"
        placeholder="Назва, SKU або штрих-код"
        @focus="$event.target.select()"
      />
      <ComboboxTrigger :class="styles.trigger" aria-label="Показати список товарів">
        <ChevronDown :size="16" />
      </ComboboxTrigger>
    </ComboboxAnchor>

    <ComboboxPortal>
      <ComboboxContent :class="styles.content" position="popper" :side-offset="4">
        <ComboboxViewport :class="styles.viewport">
          <p v-if="!found.length" :class="styles.empty">Товарів не знайдено</p>
          <ComboboxItem v-for="p in found" :key="p.id" :value="p.id" :class="styles.item">
            <span>[{{ p.sku }}] {{ p.name }}</span>
            <span :class="styles.note">{{ describe(p) }}</span>
          </ComboboxItem>
        </ComboboxViewport>
      </ComboboxContent>
    </ComboboxPortal>
  </ComboboxRoot>
</template>
