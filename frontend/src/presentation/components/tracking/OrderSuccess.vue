<script setup>
import { CircleCheck, Copy } from '@lucide/vue';
import { useTracking } from '../../../application/useTracking.js';
import ui from '../../../styles/controls.module.scss';
import styles from './OrderSuccess.module.scss';

const { placedOrderId, copyOrderNumber } = useTracking();
</script>

<template>
  <div :class="styles.success" role="status">
    <CircleCheck :size="28" :class="styles.icon" />
    <div>
      <p :class="styles.title">Замовлення оформлено</p>
      <p :class="styles.hint">Збережіть номер: за ним можна перевірити статус</p>
      <div :class="styles.row">
        <strong :class="styles.number">{{ placedOrderId }}</strong>
        <button type="button" :class="[ui.btn, ui.outline, ui.sm]" @click="copyOrderNumber">
          <Copy :size="14" />
          Копіювати
        </button>
      </div>
    </div>
  </div>
</template>
