<script setup>
import { useTracking } from '../../../application/useTracking.js';
import { STATUS_LABELS } from '../../../domain/labels.js';
import ui from '../../../styles/controls.module.scss';
import StatusBadge from '../StatusBadge.vue';
import OrderSuccess from './OrderSuccess.vue';
import styles from './TrackingTab.module.scss';

const { orderNumber, order, error, placedOrderId, findOrder } = useTracking();
</script>

<template>
  <div :class="ui.panel">
    <div :class="ui.panelTitle">
      <span>Відстеження замовлення</span>
    </div>

    <OrderSuccess v-if="placedOrderId" />

    <form :class="ui.toolbar" @submit.prevent="findOrder">
      <input
        v-model="orderNumber"
        :class="[ui.input, styles.number]"
        placeholder="Номер накладної, наприклад INV-1797112474-KQ"
        aria-label="Номер накладної"
        required
      />
      <button type="submit" :class="[ui.btn, ui.green]">Перевірити статус</button>
    </form>

    <p v-if="error" :class="styles.error">{{ error }}</p>

    <div v-if="order">
      <p :class="styles.info">
        <strong>{{ order.id }}</strong> від {{ new Date(order.createdAt).toLocaleString('uk-UA') }}
        <StatusBadge :status="order.status" :label="STATUS_LABELS[order.status]" />
      </p>
      <div :class="ui.tableWrap">
        <table :class="ui.table">
          <thead>
            <tr>
              <th>Товар</th>
              <th>Ціна</th>
              <th>К-сть</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(it, idx) in order.items" :key="idx">
              <td>{{ it.productName }}</td>
              <td>{{ it.price.toFixed(2) }} грн</td>
              <td>{{ it.qty }} шт.</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p :class="styles.total">Разом: <strong>{{ order.total.toFixed(2) }} грн</strong></p>
    </div>
  </div>
</template>
