import { computed, reactive, ref } from 'vue';
import { apiFetch } from '../infrastructure/api.js';

const categories = ref([]);
const products = ref([]);
const selectedCategory = ref('');
const selectedBadge = ref('');
const searchQuery = ref('');
const activeImageIdx = reactive({});
const lowStockThreshold = ref(10);

const lowStockProducts = computed(() =>
  products.value.filter((p) => Number(p.stock) <= Number(lowStockThreshold.value))
);

async function fetchConfig() {
  const res = await apiFetch('/config');
  if (res.ok) {
    const data = await res.json();
    lowStockThreshold.value = Number(data.lowStockThreshold ?? 10);
  }
}

async function fetchCategories() {
  const res = await apiFetch('/categories');
  categories.value = await res.json();
}

async function fetchProducts() {
  const params = new URLSearchParams();
  if (selectedCategory.value) params.set('category', selectedCategory.value);
  if (selectedBadge.value) params.set('badge', selectedBadge.value);
  if (searchQuery.value.trim()) params.set('q', searchQuery.value.trim());

  const res = await apiFetch(`/products?${params}`);
  products.value = await res.json();
}

function selectCategory(id) {
  selectedCategory.value = id;
  fetchProducts();
}

function selectBadge(badge) {
  selectedBadge.value = badge;
  fetchProducts();
}

function resetFilters() {
  selectedCategory.value = '';
  selectedBadge.value = '';
  searchQuery.value = '';
  fetchProducts();
}

export const useCatalog = () => ({
  categories,
  products,
  selectedCategory,
  selectedBadge,
  searchQuery,
  activeImageIdx,
  lowStockThreshold,
  lowStockProducts,
  fetchConfig,
  fetchCategories,
  fetchProducts,
  selectCategory,
  selectBadge,
  resetFilters,
});
