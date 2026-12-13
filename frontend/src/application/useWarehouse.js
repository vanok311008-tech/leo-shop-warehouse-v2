import { reactive, ref, watch } from 'vue';
import { apiFetch } from '../infrastructure/api.js';
import { loadAllData } from './useAppData.js';
import { useCatalog } from './useCatalog.js';
import { useToast } from './useToast.js';

const newProduct = reactive({
  sku: '',
  barcode: '',
  name: '',
  categoryId: '',
  badge: 'new',
  price: '',
  oldPrice: '',
  stock: 10,
});
const uploadTargetProductId = ref('');
const selectedFiles = ref([]);
const incomingForm = reactive({
  counterparty: 'LLC OptPostach Ukraine',
  productId: '',
  qty: 10,
  price: '',
});

const { categories, products, fetchProducts } = useCatalog();

watch(
  categories,
  (list) => {
    if (!list.some((c) => c.id === newProduct.categoryId)) newProduct.categoryId = list[0]?.id || '';
  },
  { immediate: true }
);

watch(products, (list) => {
  if (list.length && !uploadTargetProductId.value) {
    uploadTargetProductId.value = list[0].id;
    incomingForm.productId = list[0].id;
  }
});

async function createProduct() {
  const { notify } = useToast();
  const res = await apiFetch('/products', { method: 'POST', body: newProduct });
  const data = await res.json();
  if (!res.ok) {
    notify(data.error || 'Не вдалося додати товар');
    return;
  }
  uploadTargetProductId.value = data.id;
  Object.assign(newProduct, { sku: '', barcode: '', name: '', price: '', oldPrice: '', stock: 10 });
  await fetchProducts();
  notify(`Товар "${data.name}" додано на склад!`);
}

function pickFiles(event) {
  selectedFiles.value = Array.from(event.target.files || []);
}

async function uploadPhotos() {
  if (!uploadTargetProductId.value || !selectedFiles.value.length) return;
  const { notify } = useToast();
  const body = new FormData();
  for (const file of selectedFiles.value) {
    body.append('photos', file);
  }
  const res = await apiFetch(`/products/${uploadTargetProductId.value}/images`, { method: 'POST', body });
  const data = await res.json();
  if (!res.ok) {
    notify(data.error || 'Помилка завантаження фото');
    return;
  }
  selectedFiles.value = [];
  await fetchProducts();
  notify(`Завантажено ${data.uploaded.length} фото до товару!`);
}

async function submitIncoming() {
  if (!incomingForm.productId || !incomingForm.qty || !incomingForm.price) return;
  const { notify } = useToast();
  const res = await apiFetch('/invoices', {
    method: 'POST',
    body: {
      type: 'incoming',
      counterparty: incomingForm.counterparty,
      items: [
        {
          productId: Number(incomingForm.productId),
          qty: Number(incomingForm.qty),
          price: Number(incomingForm.price),
        },
      ],
    },
  });
  const data = await res.json();
  if (!res.ok) {
    notify(data.error || 'Помилка прихідної накладної');
    return;
  }
  incomingForm.price = '';
  await loadAllData();
  notify(`Прихід ${data.id} проведено, залишки оновлено!`);
}

export const useWarehouse = () => ({
  newProduct,
  uploadTargetProductId,
  selectedFiles,
  incomingForm,
  createProduct,
  pickFiles,
  uploadPhotos,
  submitIncoming,
});
