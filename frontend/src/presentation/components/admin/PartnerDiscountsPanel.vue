<script setup>
import { X } from '@lucide/vue';
import { useCatalog } from '../../../application/useCatalog.js';
import { usePartnerDiscounts } from '../../../application/usePartnerDiscounts.js';
import ui from '../../../styles/controls.module.scss';
import styles from './PartnerDiscountsPanel.module.scss';

const { categories } = useCatalog();
const { form, discountList, addDiscount, removeDiscount } = usePartnerDiscounts();
</script>

<template>
  <div :class="ui.panel">
    <div :class="ui.panelTitle">Знижки партнерів за категоріями</div>

    <form :class="styles.form" @submit.prevent="addDiscount">
      <div :class="[ui.formGroup, styles.category]">
        <label for="discount-category">Категорія</label>
        <select id="discount-category" v-model="form.categoryId" :class="ui.select" required>
          <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
      </div>
      <div :class="[ui.formGroup, styles.percent]">
        <label for="discount-percent">Знижка, %</label>
        <input id="discount-percent" v-model.number="form.percent" type="number" min="1" max="99" step="1" :class="ui.input" required />
      </div>
      <button type="submit" :class="[ui.btn, ui.green, styles.add]">Додати</button>
    </form>

    <p v-if="!discountList.length" :class="[ui.muted, styles.empty]">Знижок немає, партнери бачать роздрібні ціни</p>
    <div v-else :class="ui.tableWrap">
      <table :class="ui.table">
        <thead>
          <tr>
            <th>Категорія</th>
            <th>Знижка</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="discount in discountList" :key="discount.categoryId">
            <td>{{ discount.name }}</td>
            <td>{{ discount.percent }}%</td>
            <td>
              <button
                type="button"
                :class="[ui.btn, ui.danger, ui.sm]"
                :title="`Прибрати знижку: ${discount.name}`"
                :aria-label="`Прибрати знижку: ${discount.name}`"
                @click="removeDiscount(discount.categoryId)"
              >
                <X :size="16" />
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
