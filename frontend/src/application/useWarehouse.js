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
const newProductPhotos = ref([]);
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
  const photos = newProductPhotos.value;
  Object.assign(newProduct, { sku: '', barcode: '', name: '', price: '', oldPrice: '', stock: 10 });
  newProductPhotos.value = [];

  const failure = photos.length ? await attachNewPhotos(data.id, photos) : null;
  await refreshProducts();
  if (failure) notifyError(`Товар "${data.name}" додано, але фото не завантажилися. ${failure}`);
  else notify(`Товар "${data.name}" додано на склад!`);
}

async function sendPhotos(productId, files) {
  const body = new FormData();
  for (const file of files) {
    body.append('photos', file);
  }
  const res = await apiFetch(`/products/${productId}/images`, { method: 'POST', body });
  return { ok: res.ok, data: await res.json() };
}

// Failed photos move to the upload form, so that a retry does not create the product twice
async function attachNewPhotos(productId, photos) {
  const { ok, data } = await sendPhotos(productId, photos);
  if (ok) return null;
  selectedFiles.value = photos;
  return data.error || 'Помилка завантаження фото';
}

async function uploadPhotos() {
  if (!uploadTargetProductId.value || !selectedFiles.value.length) return;
  const { notify, notifyError } = useToast();
  const { ok, data } = await sendPhotos(uploadTargetProductId.value, selectedFiles.value);
  if (!ok) {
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
  newProductPhotos,
  incomingForm,
  createProduct: creation.run,
  productPending: creation.pending,
  uploadPhotos: upload.run,
  uploadPending: upload.pending,
  submitIncoming: incoming.run,
  incomingPending: incoming.pending,
});
