import { computed, reactive, ref } from 'vue';
import { apiFetch } from '../infrastructure/api.js';
import { useCatalog } from './useCatalog.js';
import { useToast } from './useToast.js';

const discounts = ref({});
const form = reactive({ categoryId: '', percent: 10 });
const { categories } = useCatalog();

const discountList = computed(() =>
  Object.entries(discounts.value).map(([categoryId, percent]) => ({
    categoryId,
    percent,
    name: categories.value.find((c) => c.id === categoryId)?.name || categoryId,
  }))
);

async function fetchDiscounts() {
  const res = await apiFetch('/admin/warehouse-config');
  if (res.ok) discounts.value = (await res.json()).partnerDiscounts;
}

async function save(nextDiscounts, message) {
  const { notify } = useToast();
  const res = await apiFetch('/admin/warehouse-config', {
    method: 'PATCH',
    body: { partnerDiscounts: nextDiscounts },
  });
  const data = await res.json();
  if (!res.ok) {
    notify(data.error || 'Помилка збереження знижки');
    return;
  }
  discounts.value = data.partnerDiscounts;
  notify(message);
}

async function addDiscount() {
  if (!form.categoryId) return;
  await save({ ...discounts.value, [form.categoryId]: form.percent }, 'Знижку для партнерів збережено');
}

async function removeDiscount(categoryId) {
  const { [categoryId]: _removed, ...rest } = discounts.value;
  await save(rest, 'Знижку для категорії прибрано');
}

export const usePartnerDiscounts = () => ({ form, discountList, fetchDiscounts, addDiscount, removeDiscount });
