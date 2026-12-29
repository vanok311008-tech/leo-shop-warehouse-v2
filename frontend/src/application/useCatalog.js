import { computed, reactive, ref } from 'vue';
import { apiFetch } from '../infrastructure/api.js';
import { withAssetUrls } from '../infrastructure/assets.js';
import { debounce } from './debounce.js';
import { latestOnly } from './latestOnly.js';
import { notifyFailure } from './notifyFailure.js';
import { useToast } from './useToast.js';

const categories = ref([]);
const products = ref([]);
const stockProducts = ref([]);
const selectedCategory = ref('');
const selectedBadge = ref('');
const searchQuery = ref('');
const activeImageIdx = reactive({});
const lowStockThreshold = ref(10);

const lowStockProducts = computed(() =>
  stockProducts.value.filter((p) => Number(p.stock) <= Number(lowStockThreshold.value))
);

async function load(path, fallback, apply) {
  const res = await apiFetch(path);
  if (!res.ok) return notifyFailure(res, fallback);
  apply(await res.json());
}

const fetchConfig = () =>
  load('/config', 'Не вдалося завантажити налаштування', (data) => {
    lowStockThreshold.value = Number(data.lowStockThreshold ?? 10);
  });

const fetchCategories = () =>
  load('/categories', 'Не вдалося завантажити категорії', (data) => {
    categories.value = data;
  });

const PRODUCTS_FAILURE = 'Не вдалося завантажити товари';

const catalogRequest = latestOnly(
  () => {
    const params = new URLSearchParams();
    if (selectedCategory.value) params.set('category', selectedCategory.value);
    if (selectedBadge.value) params.set('badge', selectedBadge.value);
    if (searchQuery.value.trim()) params.set('q', searchQuery.value.trim());
    return apiFetch(`/products?${params}`);
  },
  async (res) => {
    if (!res.ok) return notifyFailure(res, PRODUCTS_FAILURE);
    products.value = withAssetUrls(await res.json());
  }
);

const fetchProducts = catalogRequest.run;
const searchProducts = debounce(fetchProducts);

const fetchStock = () =>
  load('/products', PRODUCTS_FAILURE, (data) => {
    stockProducts.value = withAssetUrls(data);
  });

const refreshProducts = () => Promise.all([fetchProducts(), fetchStock()]);

async function changeBadge(productId, badge) {
  const res = await apiFetch(`/products/${productId}/badge`, { method: 'PATCH', body: { badge } });
  if (res.ok) useToast().notify('Мітку товару змінено');
  else await notifyFailure(res, 'Не вдалося змінити мітку');
  await refreshProducts();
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
  stockProducts,
  catalogLoading: catalogRequest.loading,
  selectedCategory,
  selectedBadge,
  searchQuery,
  activeImageIdx,
  lowStockThreshold,
  lowStockProducts,
  fetchConfig,
  fetchCategories,
  fetchProducts,
  searchProducts,
  refreshProducts,
  selectCategory,
  selectBadge,
  resetFilters,
  changeBadge,
});
