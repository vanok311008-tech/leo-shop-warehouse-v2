import { nextStatuses } from '../application/invoiceStatus.js';
import { BACKUP_VERSION } from '../application/backup.js';
import { toRelativeUploadUrl } from '../application/productImage.js';

const toMoney = (value) => (value === null ? null : Number(value));
const toFixedMoney = (value) => (value === null ? null : value.toFixed(2));
const toFlag = (value) => (value ? 1 : 0);

export function toProductDto(product) {
  return {
    id: product.id,
    sku: product.sku,
    barcode: product.barcode,
    name: product.name,
    categoryId: product.categoryId,
    categoryName: product.category.name,
    badge: product.badge,
    price: toMoney(product.price),
    oldPrice: toMoney(product.oldPrice),
    stock: product.stock,
    images: product.images.map((image) => image.url),
  };
}

function toInvoiceRow(invoice) {
  return {
    id: invoice.id,
    type: invoice.type,
    status: invoice.status,
    counterparty: invoice.counterparty,
    user_id: invoice.userId,
    total: invoice.total,
    created_at: invoice.createdAt,
  };
}

export function toInvoiceDto(invoice) {
  return {
    ...toInvoiceRow(invoice),
    total: toMoney(invoice.total),
    nextStatuses: nextStatuses(invoice.type, invoice.status),
    items: invoice.items.map((item) => ({
      productId: item.productId,
      productName: item.product.name,
      sku: item.product.sku,
      barcode: item.product.barcode,
      qty: item.qty,
      price: toMoney(item.price),
    })),
  };
}

export function toUserDto(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    company_name: user.companyName,
    active: toFlag(user.active),
    created_at: user.createdAt,
  };
}

export function toMessageDto(message) {
  return {
    id: message.id,
    from_name: message.fromName,
    to_role: message.toRole,
    text: message.text,
    created_at: message.createdAt,
  };
}

export function toBackupDto({ users, categories, products, images, invoices, items, messages, settings }) {
  return {
    version: BACKUP_VERSION,
    users: users.map((user) => ({ ...toUserDto(user), password_hash: user.passwordHash })),
    categories: categories.map(({ id, name, partnerDiscount }) => ({ id, name, partner_discount: partnerDiscount })),
    settings: settings.map(({ id, lowStockThreshold }) => ({ id, low_stock_threshold: lowStockThreshold })),
    messages: messages.map(toMessageDto),
    products: products.map((product) => ({
      id: product.id,
      sku: product.sku,
      barcode: product.barcode,
      name: product.name,
      category_id: product.categoryId,
      badge: product.badge,
      price: toFixedMoney(product.price),
      old_price: toFixedMoney(product.oldPrice),
      stock: product.stock,
      created_at: product.createdAt,
    })),
    images: images.map((image) => ({
      id: image.id,
      product_id: image.productId,
      url: image.url,
      is_main: toFlag(image.isMain),
    })),
    invoices: invoices.map((invoice) => ({ ...toInvoiceRow(invoice), total: toFixedMoney(invoice.total) })),
    items: items.map((item) => ({
      id: item.id,
      invoice_id: item.invoiceId,
      product_id: item.productId,
      qty: item.qty,
      price: toFixedMoney(item.price),
    })),
  };
}

const fromDate = (value) => (value === null ? null : new Date(value));

// Settings and discounts are optional: copies made before they moved into the database lack them
export function fromBackupDto({ users, categories, products, images, invoices, items, messages, settings }) {
  return {
    settings: settings?.map(({ id, low_stock_threshold }) => ({ id, lowStockThreshold: low_stock_threshold })),
    users: users.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      passwordHash: user.password_hash,
      role: user.role,
      companyName: user.company_name,
      active: Boolean(user.active),
      createdAt: fromDate(user.created_at),
    })),
    categories: categories.map(({ id, name, partner_discount }) => ({ id, name, partnerDiscount: partner_discount })),
    products: products.map((product) => ({
      id: product.id,
      sku: product.sku,
      barcode: product.barcode,
      name: product.name,
      categoryId: product.category_id,
      badge: product.badge,
      price: product.price,
      oldPrice: product.old_price,
      stock: product.stock,
      createdAt: fromDate(product.created_at),
    })),
    images: images.map((image) => ({
      id: image.id,
      productId: image.product_id,
      url: toRelativeUploadUrl(image.url),
      isMain: Boolean(image.is_main),
    })),
    invoices: invoices.map((invoice) => ({
      id: invoice.id,
      type: invoice.type,
      status: invoice.status,
      counterparty: invoice.counterparty,
      userId: invoice.user_id,
      total: invoice.total,
      createdAt: fromDate(invoice.created_at),
    })),
    items: items.map((item) => ({
      id: item.id,
      invoiceId: item.invoice_id,
      productId: item.product_id,
      qty: item.qty,
      price: item.price,
    })),
    messages: messages.map((message) => ({
      id: message.id,
      fromName: message.from_name,
      toRole: message.to_role,
      text: message.text,
      createdAt: fromDate(message.created_at),
    })),
  };
}
