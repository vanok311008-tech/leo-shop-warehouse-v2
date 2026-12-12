<script setup>
import { ref, reactive, computed, onMounted } from 'vue';
import { ArrowRight, X } from '@lucide/vue';

const API = 'http://localhost:4000/api';

// Auth & Role state (starts with Gate screen so user chooses role or logs in)
const entered = ref(false);
const token = ref(localStorage.getItem('leo_token') || '');
const currentUser = ref(JSON.parse(localStorage.getItem('leo_user') || 'null'));
const activeTab = ref('catalog');
const toastMsg = ref('');

const loginForm = reactive({
  email: 'sklad@leoshop.ua',
  password: '123456',
});
const loginError = ref('');

// Warehouse config state
const lowStockThreshold = ref(10);
const thresholdInput = ref(10);

// Catalog & Cart state
const categories = ref([]);
const products = ref([]);
const selectedCategory = ref('');
const selectedBadge = ref('');
const searchQuery = ref('');
const activeImageIdx = reactive({});
const cart = ref([]);
const guestName = ref('');

// Invoices & Admin state
const invoices = ref([]);
const invoiceTypeFilter = ref('');
const invoiceSearchQuery = ref('');
const selectedInvoice = ref(null);

const systemStats = ref(null);
const usersList = ref([]);
const messages = ref([]);
const backups = ref([]);

// Storekeeper forms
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

const adminMsgText = ref('');
const adminMsgRole = ref('storekeeper');

function notify(msg) {
  toastMsg.value = msg;
  setTimeout(() => {
    if (toastMsg.value === msg) toastMsg.value = '';
  }, 3200);
}

const roleLabel = computed(() => {
  if (!currentUser.value) return 'Гість (Покупець)';
  const map = {
    admin: 'Адміністратор складу',
    storekeeper: 'Комірник',
    partner: 'Оптовий партнер',
  };
  return map[currentUser.value.role] || currentUser.value.role;
});

const lowStockProducts = computed(() =>
  products.value.filter((p) => Number(p.stock) <= Number(lowStockThreshold.value))
);

function authHeaders() {
  return token.value ? { Authorization: `Bearer ${token.value}` } : {};
}

async function fetchConfig() {
  const res = await fetch(`${API}/config`);
  if (res.ok) {
    const data = await res.json();
    lowStockThreshold.value = Number(data.lowStockThreshold ?? 10);
    thresholdInput.value = lowStockThreshold.value;
  }
}

async function handleLogin() {
  loginError.value = '';
  try {
    const res = await fetch(`${API}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(loginForm),
    });
    const data = await res.json();
    if (!res.ok) {
      loginError.value = data.error || 'Помилка авторизації';
      return;
    }
    token.value = data.token;
    currentUser.value = data.user;
    localStorage.setItem('leo_token', data.token);
    localStorage.setItem('leo_user', JSON.stringify(data.user));
    entered.value = true;
    activeTab.value = data.user.role === 'admin' ? 'admin' : 'catalog';
    await loadAllData();
    notify(`Вхід виконано: ${data.user.name}`);
  } catch {
    loginError.value = 'Сервер Hono (port 4000) недоступний';
  }
}

async function enterAsGuest() {
  token.value = '';
  currentUser.value = null;
  localStorage.removeItem('leo_token');
  localStorage.removeItem('leo_user');
  invoices.value = [];
  messages.value = [];
  selectedInvoice.value = null;
  entered.value = true;
  activeTab.value = 'catalog';
  await loadAllData();
  notify('Ви увійшли в режим гостя (покупця)');
}

function logoutToGate() {
  token.value = '';
  currentUser.value = null;
  localStorage.removeItem('leo_token');
  localStorage.removeItem('leo_user');
  entered.value = false;
  cart.value = [];
  invoices.value = [];
  messages.value = [];
  selectedInvoice.value = null;
}

function fillPreset(email) {
  loginForm.email = email;
  loginForm.password = '123456';
}

async function fetchCategories() {
  const res = await fetch(`${API}/categories`);
  categories.value = await res.json();
  if (!categories.value.some((c) => c.id === newProduct.categoryId)) {
    newProduct.categoryId = categories.value[0]?.id || '';
  }
}

async function fetchProducts() {
  const params = new URLSearchParams();
  if (selectedCategory.value) params.set('category', selectedCategory.value);
  if (selectedBadge.value) params.set('badge', selectedBadge.value);
  if (searchQuery.value.trim()) params.set('q', searchQuery.value.trim());

  const res = await fetch(`${API}/products?${params.toString()}`);
  products.value = await res.json();
  if (products.value.length && !uploadTargetProductId.value) {
    uploadTargetProductId.value = products.value[0].id;
    incomingForm.productId = products.value[0].id;
  }
}

async function fetchInvoices() {
  if (!currentUser.value) {
    invoices.value = [];
    return;
  }

  const params = new URLSearchParams();
  if (invoiceTypeFilter.value) params.set('type', invoiceTypeFilter.value);
  if (invoiceSearchQuery.value.trim()) params.set('q', invoiceSearchQuery.value.trim());

  const res = await fetch(`${API}/invoices?${params.toString()}`, { headers: authHeaders() });
  if (res.status === 401) {
    logoutToGate();
    return;
  }
  invoices.value = res.ok ? await res.json() : [];
  if (selectedInvoice.value) {
    const updated = invoices.value.find((i) => i.id === selectedInvoice.value.id);
    if (updated) selectedInvoice.value = updated;
  }
}

async function fetchRoleData() {
  if (!currentUser.value) return;
  const msgRes = await fetch(`${API}/messages`, { headers: authHeaders() });
  if (msgRes.ok) messages.value = await msgRes.json();

  if (currentUser.value.role === 'admin') {
    const [sysRes, usrRes, bkpRes] = await Promise.all([
      fetch(`${API}/admin/system`, { headers: authHeaders() }),
      fetch(`${API}/admin/users`, { headers: authHeaders() }),
      fetch(`${API}/admin/backups`, { headers: authHeaders() }),
    ]);
    if (sysRes.ok) systemStats.value = await sysRes.json();
    if (usrRes.ok) usersList.value = await usrRes.json();
    if (bkpRes.ok) backups.value = await bkpRes.json();
  }
}

async function loadAllData() {
  await Promise.all([fetchConfig(), fetchCategories(), fetchProducts(), fetchInvoices()]);
  await fetchRoleData();
}

function addToCart(product) {
  if (product.stock <= 0) return;
  const existing = cart.value.find((i) => i.productId === product.id);
  if (existing) {
    existing.max = product.stock;
    if (existing.qty < product.stock) existing.qty++;
  } else {
    cart.value.push({
      productId: product.id,
      name: product.name,
      sku: product.sku,
      price: product.price,
      qty: 1,
      max: product.stock,
    });
  }
  notify(`Додано в кошик: ${product.name}`);
}

function clampQty(item) {
  item.qty = Math.min(Math.max(Math.trunc(Number(item.qty)) || 1, 1), item.max);
}

function removeFromCart(productId) {
  cart.value = cart.value.filter((i) => i.productId !== productId);
}

const cartTotal = computed(() =>
  cart.value.reduce((sum, item) => sum + item.price * item.qty, 0)
);

async function submitOrder() {
  if (!cart.value.length) return;
  const counterparty = currentUser.value
    ? currentUser.value.companyName || currentUser.value.name
    : guestName.value.trim() || 'Роздрібний клієнт Leo Shop';

  const res = await fetch(`${API}/invoices`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({
      type: 'outgoing',
      counterparty,
      items: cart.value.map((c) => ({ productId: c.productId, qty: c.qty })),
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    notify(data.error || 'Помилка оформлення замовлення');
    return;
  }
  cart.value = [];
  guestName.value = '';
  await loadAllData();
  activeTab.value = currentUser.value ? 'invoices' : 'catalog';
  notify(`Накладну ${data.id} успішно створено!`);
}

async function createProduct() {
  const res = await fetch(`${API}/products`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(newProduct),
  });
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

function onFilesPicked(e) {
  selectedFiles.value = Array.from(e.target.files || []);
}

async function uploadPhotos() {
  if (!uploadTargetProductId.value || !selectedFiles.value.length) return;
  const fd = new FormData();
  for (const file of selectedFiles.value) {
    fd.append('photos', file);
  }
  const res = await fetch(`${API}/products/${uploadTargetProductId.value}/images`, {
    method: 'POST',
    headers: authHeaders(),
    body: fd,
  });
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
  const res = await fetch(`${API}/invoices`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({
      type: 'incoming',
      counterparty: incomingForm.counterparty,
      items: [
        {
          productId: Number(incomingForm.productId),
          qty: Number(incomingForm.qty),
          price: Number(incomingForm.price),
        },
      ],
    }),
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

const forwardStatus = (invoice) => invoice.nextStatuses.find((status) => status !== 'cancelled');

async function updateInvoiceStatus(id, status) {
  const res = await fetch(`${API}/invoices/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ status }),
  });
  const data = await res.json();
  await Promise.all([fetchInvoices(), fetchProducts()]);
  notify(res.ok ? `Статус накладної ${id} змінено на ${status}` : data.error || 'Помилка зміни статусу');
}

function cancelInvoice(id) {
  if (window.confirm(`Скасувати накладну ${id}? Цю дію не можна відмінити`)) {
    updateInvoiceStatus(id, 'cancelled');
  }
}

async function saveLowStockThreshold() {
  const res = await fetch(`${API}/admin/warehouse-config`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ lowStockThreshold: Number(thresholdInput.value) }),
  });
  const data = await res.json();
  if (!res.ok) {
    notify(data.error || 'Помилка збереження порогу');
    return;
  }
  lowStockThreshold.value = Number(data.lowStockThreshold);
  await fetchRoleData();
  notify(`Поріг низьких залишків оновлено: ${lowStockThreshold.value} шт.`);
}

async function sendAdminMessage() {
  if (!adminMsgText.value.trim()) return;
  await fetch(`${API}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ toRole: adminMsgRole.value, text: adminMsgText.value }),
  });
  adminMsgText.value = '';
  await fetchRoleData();
  notify('Повідомлення надіслано персоналу');
}

async function createBackup() {
  const res = await fetch(`${API}/admin/backups`, {
    method: 'POST',
    headers: authHeaders(),
  });
  if (res.ok) {
    await fetchRoleData();
    notify('Резервну копію бази даних створено');
  }
}

async function downloadBackup(fileName) {
  const res = await fetch(`${API}/admin/backups/${encodeURIComponent(fileName)}`, {
    headers: authHeaders(),
  });
  if (!res.ok) {
    notify('Не вдалося завантажити бекап');
    return;
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

async function restoreBackup(fileName) {
  if (!window.confirm(`Відновити базу з ${fileName}? Усі поточні дані буде замінено`)) return;
  const res = await fetch(`${API}/admin/backups/${encodeURIComponent(fileName)}/restore`, {
    method: 'POST',
    headers: authHeaders(),
  });
  const data = await res.json();
  if (!res.ok) {
    notify(data.error || 'Не вдалося відновити бекап');
    return;
  }
  cart.value = [];
  selectedInvoice.value = null;
  uploadTargetProductId.value = '';
  await loadAllData();
  notify('Базу даних відновлено з резервної копії');
}

function badgeLabel(badge) {
  return { hit: 'Хіт продажів', sale: 'Акція', new: 'Новинка' }[badge] || '';
}

function stockClass(stock) {
  if (stock <= 0) return 'out';
  if (stock <= lowStockThreshold.value) return 'low';
  return 'in';
}

onMounted(() => {
  if (token.value && currentUser.value) {
    entered.value = true;
    loadAllData();
  }
});
</script>

<template>
  <!-- 1. ENTRY & AUTH SCREEN -->
  <div v-if="!entered" class="auth-screen">
    <div class="auth-screen__box">
      <div class="auth-screen__left">
        <div>
          <h1 style="font-size: 28px; margin-bottom: 10px;">LEO SHOP</h1>
          <p style="opacity: 0.92; font-size: 15px;">
            Автоматизована система управління складом, накладними та оптово-роздрібними продажами.
          </p>
        </div>
        <div style="font-size: 13px; opacity: 0.9;">
          <p style="margin-bottom: 8px;"><strong>Ролі в системі:</strong></p>
          <p>• Гість — перегляд каталогу та швидке замовлення</p>
          <p>• Партнер — оптові накладні та контроль відвантажень</p>
          <p>• Комірник — прихід товарів, артикули та фотогалерея</p>
          <p>• Адміністратор — моніторинг сервера, БД та бекапи</p>
        </div>
      </div>

      <div class="auth-screen__right">
        <h2 style="margin-bottom: 6px;">Вхід у систему</h2>
        <p style="color: #6c757d; font-size: 13px; margin-bottom: 14px;">
          Оберіть роль для швидкого тесту або увійдіть як гість:
        </p>

        <div class="role-presets">
          <button type="button" class="role-preset-btn" @click="fillPreset('sklad@leoshop.ua')">
            <strong>Комірник</strong>
            <span>sklad@leoshop.ua</span>
          </button>
          <button type="button" class="role-preset-btn" @click="fillPreset('partner@leoshop.ua')">
            <strong>Партнер</strong>
            <span>partner@leoshop.ua</span>
          </button>
          <button type="button" class="role-preset-btn" @click="fillPreset('admin@leoshop.ua')">
            <strong>Адміністратор</strong>
            <span>admin@leoshop.ua</span>
          </button>
          <button type="button" class="role-preset-btn" @click="enterAsGuest">
            <strong>Увійти як Гість</strong>
            <span>Без пароля →</span>
          </button>
        </div>

        <form @submit.prevent="handleLogin">
          <div class="form-group">
            <label>Email співробітника або партнера</label>
            <input v-model="loginForm.email" type="email" class="input" required />
          </div>
          <div class="form-group">
            <label>Пароль</label>
            <input v-model="loginForm.password" type="password" class="input" required />
          </div>
          <p v-if="loginError" style="color: #e53935; font-size: 13px; margin-bottom: 10px;">
            {{ loginError }}
          </p>
          <div style="display: flex; gap: 10px; margin-top: 14px;">
            <button type="submit" class="btn btn--green" style="flex: 1;">Увійти в кабінет</button>
            <button type="button" class="btn btn--outline" @click="enterAsGuest">Режим гостя</button>
          </div>
        </form>
      </div>
    </div>
  </div>

  <!-- 2. MAIN WORKSPACE -->
  <div v-else>
    <header class="topbar">
      <div class="topbar__inner">
        <div class="topbar__brand">
          <span>LEO SHOP</span>
          <span class="tag">WMS Склад</span>
        </div>

        <nav class="topbar__nav">
          <button
            class="topbar__tab"
            :class="{ active: activeTab === 'catalog' }"
            @click="activeTab = 'catalog'"
          >
            Каталог товарів
          </button>
          <button
            class="topbar__tab"
            :class="{ active: activeTab === 'cart' }"
            @click="activeTab = 'cart'"
          >
            Кошик / Замовлення ({{ cart.length }})
          </button>
          <button
            v-if="currentUser"
            class="topbar__tab"
            :class="{ active: activeTab === 'invoices' }"
            @click="activeTab = 'invoices'"
          >
            Накладні ({{ invoices.length }})
          </button>
          <button
            v-if="currentUser && ['storekeeper', 'admin'].includes(currentUser.role)"
            class="topbar__tab"
            :class="{ active: activeTab === 'warehouse' }"
            @click="activeTab = 'warehouse'"
          >
            Прихід та товари
          </button>
          <button
            v-if="currentUser && currentUser.role === 'admin'"
            class="topbar__tab"
            :class="{ active: activeTab === 'admin' }"
            @click="activeTab = 'admin'"
          >
            Адміністрування
          </button>
        </nav>

        <div class="topbar__user">
          <span class="role-pill" :class="currentUser ? `role-pill--${currentUser.role}` : ''">
            {{ roleLabel }}
          </span>
          <span v-if="currentUser"><strong>{{ currentUser.name }}</strong></span>
          <button class="btn btn--outline btn--sm" @click="logoutToGate">
            {{ currentUser ? 'Вийти' : 'Змінити роль' }}
          </button>
        </div>
      </div>
    </header>

    <main class="container">
      <!-- Storekeeper notification banner -->
      <div
        v-if="currentUser && messages.length"
        class="panel"
        style="padding: 12px 16px; background: #fff9f2; border-color: #ffd5a8;"
      >
        <strong>Сповіщення від адміністратора:</strong>
        {{ messages[0].text }}
      </div>

      <!-- Low stock alert for staff -->
      <div
        v-if="currentUser && ['storekeeper', 'admin'].includes(currentUser.role) && lowStockProducts.length"
        class="panel"
        style="padding: 12px 16px; background: #fff4f4; border-color: #f5b7b1;"
      >
        <strong>Критичні залишки (≤ {{ lowStockThreshold }} шт.):</strong>
        {{ lowStockProducts.slice(0, 5).map((p) => `${p.name} (${p.stock} шт.)`).join(', ') }}
        <span v-if="lowStockProducts.length > 5">та ще {{ lowStockProducts.length - 5 }}</span>
      </div>

      <!-- TAB 1: CATALOG -->
      <div v-if="activeTab === 'catalog'" class="catalog-layout">
        <aside class="sidebar">
          <div class="sidebar__title">Категорії Leo Shop</div>
          <button
            class="sidebar__item"
            :class="{ active: selectedCategory === '' }"
            @click="selectedCategory = ''; fetchProducts()"
          >
            Усі товари складу
          </button>
          <button
            v-for="cat in categories"
            :key="cat.id"
            class="sidebar__item"
            :class="{ active: selectedCategory === cat.id }"
            @click="selectedCategory = cat.id; fetchProducts()"
          >
            {{ cat.name }}
          </button>

          <div class="sidebar__title" style="margin-top: 18px;">Фільтр за мітками</div>
          <button
            class="sidebar__item"
            :class="{ active: selectedBadge === '' }"
            @click="selectedBadge = ''; fetchProducts()"
          >
            Усі мітки
          </button>
          <button
            class="sidebar__item"
            :class="{ active: selectedBadge === 'hit' }"
            @click="selectedBadge = 'hit'; fetchProducts()"
          >
            Хіт продажів
          </button>
          <button
            class="sidebar__item"
            :class="{ active: selectedBadge === 'sale' }"
            @click="selectedBadge = 'sale'; fetchProducts()"
          >
            Акція
          </button>
          <button
            class="sidebar__item"
            :class="{ active: selectedBadge === 'new' }"
            @click="selectedBadge = 'new'; fetchProducts()"
          >
            Новинка
          </button>
        </aside>

        <section>
          <div class="toolbar">
            <input
              v-model="searchQuery"
              class="input"
              style="max-width: 440px;"
              placeholder="Пошук за назвою, кодом SKU або штрих-кодом..."
              @input="fetchProducts"
            />
            <button class="btn btn--outline" @click="selectedCategory = ''; selectedBadge = ''; searchQuery = ''; fetchProducts()">
              Скинути фільтри
            </button>
          </div>

          <div class="products-grid">
            <article v-for="prod in products" :key="prod.id" class="product-card">
              <div>
                <span
                  v-if="prod.badge && prod.badge !== 'none'"
                  class="product-card__badge"
                  :class="`product-card__badge--${prod.badge}`"
                >
                  {{ badgeLabel(prod.badge) }}
                </span>

                <div class="product-card__img-wrap">
                  <img
                    loading="lazy"
                    :src="prod.images[activeImageIdx[prod.id] || 0] || 'https://placehold.co/400x400?text=No+Photo'"
                    :alt="prod.name"
                  />
                </div>

                <!-- Multi-photo thumbnails -->
                <div v-if="prod.images && prod.images.length > 1" class="product-card__thumbs">
                  <img
                    v-for="(imgUrl, idx) in prod.images"
                    :key="idx"
                    loading="lazy"
                    :src="imgUrl"
                    :class="{ active: (activeImageIdx[prod.id] || 0) === idx }"
                    @click="activeImageIdx[prod.id] = idx"
                  />
                </div>

                <div class="product-card__meta">
                  <span>Код: {{ prod.sku }}</span>
                  <span>ШК: {{ prod.barcode }}</span>
                </div>

                <h3 class="product-card__title">{{ prod.name }}</h3>
              </div>

              <div>
                <div class="product-card__prices">
                  <span class="price">{{ prod.price }} грн</span>
                  <span v-if="prod.oldPrice" class="old-price">{{ prod.oldPrice }} грн</span>
                </div>

                <div
                  class="product-card__stock"
                  :class="stockClass(prod.stock)"
                >
                  {{ prod.stock > 0 ? `В наявності на складі: ${prod.stock} шт.` : 'Немає в наявності' }}
                </div>

                <button
                  class="btn btn--green"
                  style="width: 100%;"
                  :disabled="prod.stock <= 0"
                  @click="addToCart(prod)"
                >
                  {{ prod.stock > 0 ? 'Додати до замовлення' : 'Очікується поставка' }}
                </button>
              </div>
            </article>
          </div>
        </section>
      </div>

      <!-- TAB 2: CART / OUTGOING INVOICE -->
      <div v-if="activeTab === 'cart'" class="panel">
        <div class="panel__title">
          <span>Формування видаткової накладної / замовлення</span>
        </div>

        <div v-if="!cart.length" style="color: #6c757d;">
          Кошик порожній. Перейдіть у каталог, щоб обрати товари зі складу.
        </div>

        <div v-else>
          <table class="table" style="margin-bottom: 16px;">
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
                    class="input"
                    style="width: 80px;"
                    @change="clampQty(item)"
                  />
                </td>
                <td><strong>{{ (item.price * item.qty).toFixed(2) }} грн</strong></td>
                <td>
                  <button class="btn btn--danger btn--sm" @click="removeFromCart(item.productId)">
                    Видалити
                  </button>
                </td>
              </tr>
            </tbody>
          </table>

          <div v-if="!currentUser" class="form-group" style="max-width: 360px;">
            <label>ПІБ покупця або телефон для резерву</label>
            <input v-model="guestName" class="input" placeholder="Наприклад: Коваленко Іван, +380..." />
          </div>

          <div style="display: flex; align-items: center; justify-content: space-between; margin-top: 16px;">
            <div style="font-size: 18px;">
              Разом до сплати: <strong>{{ cartTotal.toFixed(2) }} грн</strong>
            </div>
            <button class="btn btn--orange" @click="submitOrder">
              Підтвердити замовлення та списати зі складу
            </button>
          </div>
        </div>
      </div>

      <!-- TAB 3: INVOICES -->
      <div v-if="activeTab === 'invoices'" class="panel">
        <div class="panel__title">
          <span>Журнал складських накладних (Прихід / Розхід)</span>
          <button class="btn btn--outline btn--sm" @click="fetchInvoices">Оновити</button>
        </div>

        <div class="toolbar" style="margin-bottom: 14px; gap: 10px; flex-wrap: wrap;">
          <select v-model="invoiceTypeFilter" class="select" style="max-width: 210px;" @change="fetchInvoices">
            <option value="">Усі типи накладних</option>
            <option value="incoming">Прихідні (+)</option>
            <option value="outgoing">Видаткові (-)</option>
          </select>
          <input
            v-model="invoiceSearchQuery"
            class="input"
            style="max-width: 320px;"
            placeholder="Пошук за № накладної або контрагентом..."
            @input="fetchInvoices"
          />
        </div>

        <table class="table">
          <thead>
            <tr>
              <th>№ Накладної</th>
              <th>Тип</th>
              <th>Контрагент / Клієнт</th>
              <th>Позиції</th>
              <th>Сума</th>
              <th>Статус</th>
              <th>Деталі</th>
              <th v-if="currentUser && ['storekeeper', 'admin'].includes(currentUser.role)">Керування</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="inv in invoices" :key="inv.id">
              <td class="invoice-number"><strong>{{ inv.id }}</strong></td>
              <td>{{ inv.type === 'incoming' ? 'Прихідна (+)' : 'Видаткова (-)' }}</td>
              <td>{{ inv.counterparty }}</td>
              <td>
                <div v-for="(it, idx) in inv.items" :key="idx">
                  {{ it.productName }} × {{ it.qty }} шт.
                </div>
              </td>
              <td><strong>{{ inv.total.toFixed(2) }} грн</strong></td>
              <td>
                <span class="status-badge" :class="`status-badge--${inv.status}`">
                  {{ inv.status }}
                </span>
              </td>
              <td>
                <button class="btn btn--outline btn--sm" @click="selectedInvoice = inv">
                  Детально
                </button>
              </td>
              <td v-if="currentUser && ['storekeeper', 'admin'].includes(currentUser.role)">
                <div class="invoice-actions">
                  <button
                    v-if="forwardStatus(inv)"
                    type="button"
                    class="btn btn--outline btn--sm"
                    :title="`Наступний статус: ${forwardStatus(inv)}`"
                    :aria-label="`Наступний статус: ${forwardStatus(inv)}`"
                    @click="updateInvoiceStatus(inv.id, forwardStatus(inv))"
                  >
                    <ArrowRight :size="16" />
                  </button>
                  <button
                    v-if="inv.nextStatuses.includes('cancelled')"
                    type="button"
                    class="btn btn--danger btn--sm"
                    title="Скасувати замовлення"
                    aria-label="Скасувати замовлення"
                    @click="cancelInvoice(inv.id)"
                  >
                    <X :size="16" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>

        <!-- Invoice details modal -->
        <div
          v-if="selectedInvoice"
          style="position: fixed; inset: 0; background: rgba(0, 0, 0, 0.45); display: flex; align-items: center; justify-content: center; z-index: 999; padding: 16px;"
          @click.self="selectedInvoice = null"
        >
          <div class="panel" style="max-width: 720px; width: 100%; margin: 0;">
            <div class="panel__title">
              <span>Накладна {{ selectedInvoice.id }} — Деталі</span>
              <button class="btn btn--outline btn--sm" @click="selectedInvoice = null">Закрити</button>
            </div>
            <p style="font-size: 14px; margin-bottom: 12px;">
              <strong>Тип:</strong> {{ selectedInvoice.type === 'incoming' ? 'Прихідна (+)' : 'Видаткова (-)' }} |
              <strong>Контрагент:</strong> {{ selectedInvoice.counterparty }} |
              <strong>Статус:</strong> {{ selectedInvoice.status }}
            </p>
            <table class="table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Товар</th>
                  <th>Ціна</th>
                  <th>К-сть</th>
                  <th>Сума</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(it, idx) in selectedInvoice.items" :key="idx">
                  <td>{{ it.sku }}</td>
                  <td>{{ it.productName }}</td>
                  <td>{{ Number(it.price).toFixed(2) }} грн</td>
                  <td>{{ it.qty }} шт.</td>
                  <td><strong>{{ (Number(it.price) * Number(it.qty)).toFixed(2) }} грн</strong></td>
                </tr>
              </tbody>
            </table>
            <div style="text-align: right; margin-top: 14px; font-size: 17px;">
              Разом по накладній: <strong>{{ Number(selectedInvoice.total).toFixed(2) }} грн</strong>
            </div>
          </div>
        </div>
      </div>

      <!-- TAB 4: STOREKEEPER WORKSPACE -->
      <div v-if="activeTab === 'warehouse'" class="grid-2">
        <div class="panel">
          <div class="panel__title">Додати новий товар на склад</div>
          <form @submit.prevent="createProduct">
            <div class="grid-2" style="gap: 10px;">
              <div class="form-group">
                <label>Артикул (SKU)</label>
                <input v-model="newProduct.sku" class="input" placeholder="Напр. 904512" required />
              </div>
              <div class="form-group">
                <label>Штрих-код (EAN)</label>
                <input v-model="newProduct.barcode" class="input" placeholder="482000..." required />
              </div>
            </div>

            <div class="form-group">
              <label>Назва товару</label>
              <input v-model="newProduct.name" class="input" placeholder="Напр. Термос Leo 1.0L" required />
            </div>

            <div class="grid-2" style="gap: 10px;">
              <div class="form-group">
                <label>Категорія</label>
                <select v-model="newProduct.categoryId" class="select">
                  <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}</option>
                </select>
              </div>
              <div class="form-group">
                <label>Маркетингова мітка</label>
                <select v-model="newProduct.badge" class="select">
                  <option value="none">Без мітки</option>
                  <option value="hit">Хіт продажів</option>
                  <option value="sale">Акція</option>
                  <option value="new">Новинка</option>
                </select>
              </div>
            </div>

            <div class="grid-2" style="gap: 10px;">
              <div class="form-group">
                <label>Актуальна ціна (грн)</label>
                <input v-model="newProduct.price" type="number" step="0.01" min="0" class="input" required />
              </div>
              <div class="form-group">
                <label>Стара ціна (для знижки)</label>
                <input v-model="newProduct.oldPrice" type="number" step="0.01" min="0" class="input" />
              </div>
            </div>

            <div class="form-group">
              <label>Початковий залишок на складі (шт.)</label>
              <input v-model.number="newProduct.stock" type="number" min="0" class="input" required />
            </div>

            <button type="submit" class="btn btn--green">Зберегти картку товару</button>
          </form>
        </div>

        <div>
          <div class="panel">
            <div class="panel__title">Завантажити кілька фото на один товар</div>
            <div class="form-group">
              <label>Оберіть товар зі складу</label>
              <select v-model="uploadTargetProductId" class="select">
                <option v-for="p in products" :key="p.id" :value="p.id">
                  [{{ p.sku }}] {{ p.name }} (фото: {{ p.images.length }})
                </option>
              </select>
            </div>
            <div class="form-group">
              <label>Виберіть один або декілька файлів зображень</label>
              <input type="file" multiple accept="image/*" class="input" @change="onFilesPicked" />
            </div>
            <button
              class="btn btn--orange"
              :disabled="!selectedFiles.length"
              @click="uploadPhotos"
            >
              Завантажити фото ({{ selectedFiles.length }})
            </button>
          </div>

          <div class="panel">
            <div class="panel__title">Оформити прихідну накладну (поставка)</div>
            <form @submit.prevent="submitIncoming">
              <div class="form-group">
                <label>Постачальник</label>
                <input v-model="incomingForm.counterparty" class="input" required />
              </div>
              <div class="form-group">
                <label>Товар</label>
                <select v-model="incomingForm.productId" class="select">
                  <option v-for="p in products" :key="p.id" :value="p.id">
                    [{{ p.sku }}] {{ p.name }} (зараз: {{ p.stock }} шт.)
                  </option>
                </select>
              </div>
              <div class="form-group">
                <label>Кількість одиниць у поставці</label>
                <input v-model.number="incomingForm.qty" type="number" min="1" class="input" required />
              </div>
              <div class="form-group">
                <label>Закупівельна ціна (грн)</label>
                <input v-model="incomingForm.price" type="number" step="0.01" min="0.01" class="input" required />
              </div>
              <button type="submit" class="btn btn--green">Провести прихід на склад</button>
            </form>
          </div>
        </div>
      </div>

      <!-- TAB 5: ADMIN PANEL -->
      <div v-if="activeTab === 'admin'" class="grid-2">
        <div class="panel">
          <div class="panel__title">
            <span>Стан сервера та бази даних MySQL</span>
            <button class="btn btn--outline btn--sm" @click="fetchRoleData">Оновити</button>
          </div>
          <div v-if="systemStats" style="font-size: 14px; line-height: 1.9;">
            <p><strong>Платформа:</strong> {{ systemStats.platform }} (Node {{ systemStats.nodeVersion }})</p>
            <p><strong>Час безперервної роботи (Uptime):</strong> {{ systemStats.uptimeSeconds }} сек.</p>
            <p><strong>Використання RAM:</strong> {{ systemStats.memoryUsedMB }} MB / {{ systemStats.memoryTotalMB }} MB</p>
            <p><strong>База даних:</strong> {{ systemStats.dbConfig.database }} @ {{ systemStats.dbConfig.host }}:{{ systemStats.dbConfig.port }}</p>
            <p><strong>Поріг низьких залишків:</strong> {{ lowStockThreshold }} шт.</p>
          </div>

          <div style="margin-top: 14px; padding-top: 14px; border-top: 1px solid #e9ecef;">
            <div class="form-group" style="max-width: 240px;">
              <label>Налаштувати поріг низьких залишків (шт.)</label>
              <div style="display: flex; gap: 8px;">
                <input v-model.number="thresholdInput" type="number" min="0" class="input" />
                <button type="button" class="btn btn--outline btn--sm" @click="saveLowStockThreshold">
                  Зберегти
                </button>
              </div>
            </div>
          </div>

          <div style="margin-top: 16px;">
            <button class="btn btn--green" @click="createBackup">Створити резервну копію БД</button>
            <div v-if="backups.length" style="margin-top: 12px; font-size: 13px;">
              <strong>Останні бекапи:</strong>
              <ul style="padding-left: 18px; margin-top: 6px;">
                <li v-for="b in backups.slice(0, 5)" :key="b.fileName" style="margin-bottom: 6px; display: flex; align-items: center; gap: 8px;">
                  <span>{{ b.fileName }}</span>
                  <button type="button" class="btn btn--outline btn--sm" @click="downloadBackup(b.fileName)">
                    Завантажити
                  </button>
                  <button type="button" class="btn btn--danger btn--sm" @click="restoreBackup(b.fileName)">
                    Відновити
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div>
          <div class="panel">
            <div class="panel__title">Повідомлення працівникам складу</div>
            <div class="form-group">
              <label>Отримувач (роль)</label>
              <select v-model="adminMsgRole" class="select">
                <option value="storekeeper">Комірники складу</option>
                <option value="partner">Оптові партнери</option>
              </select>
            </div>
            <div class="form-group">
              <label>Текст завдання або оголошення</label>
              <textarea v-model="adminMsgText" rows="2" class="input" placeholder="Введіть повідомлення..."></textarea>
            </div>
            <button class="btn btn--orange" @click="sendAdminMessage">Надіслати сповіщення</button>
          </div>

          <div class="panel">
            <div class="panel__title">Зареєстровані користувачі системи</div>
            <table class="table">
              <thead>
                <tr>
                  <th>Ім'я</th>
                  <th>Email</th>
                  <th>Роль</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="u in usersList" :key="u.id">
                  <td>{{ u.name }}</td>
                  <td>{{ u.email }}</td>
                  <td><span class="role-pill">{{ u.role }}</span></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </main>

    <div v-if="toastMsg" class="toast">{{ toastMsg }}</div>
  </div>
</template>