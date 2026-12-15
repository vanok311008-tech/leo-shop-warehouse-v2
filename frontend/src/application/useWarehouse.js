import { reactive, ref, watch } from 'vue';
import { apiFetch } from '../infrastructure/api.js';
import { singleFlight } from './singleFlight.js';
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

const { categories, stockProducts, refreshProducts } = useCatalog();

watch(
  categories,
  (list) => {
    if (!list.some((c) => c.id === newProduct.categoryId)) newProduct.categoryId = list[0]?.id || '';
  },
  { immediate: true }
);

const keepSelected = (list, id) => (list.some((p) => p.id === id) ? id : list[0]?.id || '');

watch(
  stockProducts,
  (list) => {
    uploadTargetProductId.value = keepSelected(list, uploadTargetProductId.value);
    incomingForm.productId = keepSelected(list, incomingForm.productId);
  },
  { immediate: true }
);

async function createProduct() {
  const { notify, notifyError } = useToast();
  const res = await apiFetch('/products', { method: 'POST', body: newProduct });
  const data = await res.json();
  if (!res.ok) {
    notifyError(data.error || 'Не вдалося додати товар');
    return;
  }
  uploadTargetProductId.value = data.id;
  Object.assign(newProduct, { sku: '', barcode: '', name: '', price: '', oldPrice: '', stock: 10 });
  await refreshProducts();
  notify(`Товар "${data.name}" додано на склад!`);
}

function pickFiles(files) {
  selectedFiles.value = Array.from(files || []).filter((file) => file.type.startsWith('image/'));
}

async function uploadPhotos() {
  if (!uploadTargetProductId.value || !selectedFiles.value.length) return;
  const { notify, notifyError } = useToast();
  const body = new FormData();
  for (const file of selectedFiles.value) {
    body.append('photos', file);
  }
  const res = await apiFetch(`/products/${uploadTargetProductId.value}/images`, { method: 'POST', body });
  const data = await res.json();
  if (!res.ok) {
    notifyError(data.error || 'Помилка завантаження фото');
    return;
  }
  selectedFiles.value = [];
  await refreshProducts();
  notify(`Завантажено ${data.uploaded.length} фото до товару!`);
}

async function submitIncoming() {
  const { notify, notifyError } = useToast();
  if (!incomingForm.productId || !incomingForm.qty || !incomingForm.price) {
    notifyError('Оберіть товар і вкажіть кількість та ціну');
    return;
  }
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
    notifyError(data.error || 'Помилка прихідної накладної');
    return;
  }
  incomingForm.price = '';
  await loadAllData();
  notify(`Прихід ${data.id} проведено, залишки оновлено!`);
}

const creation = singleFlight(createProduct);
const upload = singleFlight(uploadPhotos);
const incoming = singleFlight(submitIncoming);

export const useWarehouse = () => ({
  newProduct,
  uploadTargetProductId,
  selectedFiles,
  incomingForm,
  createProduct: creation.run,
  productPending: creation.pending,
  pickFiles,
  uploadPhotos: upload.run,
  uploadPending: upload.pending,
  submitIncoming: incoming.run,
  incomingPending: incoming.pending,
});
