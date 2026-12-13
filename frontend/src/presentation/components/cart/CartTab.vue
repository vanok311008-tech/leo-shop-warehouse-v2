<script setup>
import { useCart } from '../../../application/useCart.js';
import { useSession } from '../../../application/useSession.js';
import ui from '../../../styles/controls.module.scss';
import styles from './CartTab.module.scss';

const { currentUser } = useSession();
const { cart, guestName, cartTotal, clampQty, removeFromCart, submitOrder } = useCart();
</script>

<template>
  <div :class="ui.panel">
    <div :class="ui.panelTitle">
      <span>Формування видаткової накладної / замовлення</span>
    </div>

    <div v-if="!cart.length" :class="ui.muted">
      Кошик порожній. Перейдіть у каталог, щоб обрати товари зі складу.
    </div>

    <div v-else>
      <table :class="[ui.table, styles.items]">
        <thead>
          <tr>
            <th>Артикул (SKU)</th>
            <th>Найменування</th>
            <th>Ціна</th>
            <th>Кількість</th>
            <th>Сума</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in cart" :key="item.productId">
            <td>{{ item.sku }}</td>
            <td>{{ item.name }}</td>
            <td>{{ item.price }} грн</td>
            <td>
              <input
                v-model.number="item.qty"
                type="number"
                min="1"
                :max="item.max"
                :class="[ui.input, styles.qty]"
                @change="clampQty(item)"
              />
            </td>
            <td><strong>{{ (item.price * item.qty).toFixed(2) }} грн</strong></td>
            <td>
              <button :class="[ui.btn, ui.danger, ui.sm]" @click="removeFromCart(item.productId)">Видалити</button>
            </td>
          </tr>
        </tbody>
      </table>

      <div v-if="!currentUser" :class="[ui.formGroup, styles.guest]">
        <label>ПІБ покупця або телефон для резерву</label>
        <input v-model="guestName" :class="ui.input" placeholder="Наприклад: Коваленко Іван, +380..." />
      </div>

      <div :class="styles.summary">
        <div :class="styles.total">
          Разом до сплати: <strong>{{ cartTotal.toFixed(2) }} грн</strong>
        </div>
        <button :class="[ui.btn, ui.orange]" @click="submitOrder">Підтвердити замовлення та списати зі складу</button>
      </div>
    </div>
  </div>
</template>
