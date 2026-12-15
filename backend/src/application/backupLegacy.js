const rename = (row, names) => Object.fromEntries(Object.entries(row).map(([key, value]) => [names[key] ?? key, value]));

const USER_NAMES = { password_hash: 'passwordHash', company_name: 'companyName', created_at: 'createdAt' };
const PRODUCT_NAMES = { category_id: 'categoryId', old_price: 'oldPrice', created_at: 'createdAt' };
const IMAGE_NAMES = { product_id: 'productId', is_main: 'isMain' };
const INVOICE_NAMES = { user_id: 'userId', created_at: 'createdAt' };
const ITEM_NAMES = { invoice_id: 'invoiceId', product_id: 'productId' };
const MESSAGE_NAMES = { from_name: 'fromName', to_role: 'toRole', created_at: 'createdAt' };

export function upgradeBackupV2(data) {
  return {
    ...data,
    version: 3,
    users: data.users.map((user) => {
      const upgraded = rename(user, USER_NAMES);
      return { ...upgraded, active: Boolean(upgraded.active) };
    }),
    categories: data.categories.map((category) => rename(category, { partner_discount: 'partnerDiscount' })),
    settings: data.settings?.map((row) => rename(row, { low_stock_threshold: 'lowStockThreshold' })),
    products: data.products.map((product) => rename(product, PRODUCT_NAMES)),
    images: data.images.map((image) => {
      const upgraded = rename(image, IMAGE_NAMES);
      return { ...upgraded, isMain: Boolean(upgraded.isMain) };
    }),
    invoices: data.invoices.map((invoice) => rename(invoice, INVOICE_NAMES)),
    items: data.items.map((item) => rename(item, ITEM_NAMES)),
    messages: data.messages.map((message) => rename(message, MESSAGE_NAMES)),
  };
}
