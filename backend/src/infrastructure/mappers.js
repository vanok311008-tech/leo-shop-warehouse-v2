import { nextStatuses } from '../application/invoiceStatus.js';
import { BACKUP_VERSION, normalizeBackup } from '../application/backup.js';
import { toRelativeUploadUrl } from '../application/productImage.js';

const toMoney = (value) => (value === null ? null : Number(value));
const toFixedMoney = (value) => (value === null ? null : value.toFixed(2));
const fromDate = (value) => (value === null ? null : new Date(value));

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

export function toInvoiceDto(invoice) {
  return {
    id: invoice.id,
    type: invoice.type,
    status: invoice.status,
    counterparty: invoice.counterparty,
    userId: invoice.userId,
    total: toMoney(invoice.total),
    createdAt: invoice.createdAt,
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
    companyName: user.companyName,
    active: user.active,
    createdAt: user.createdAt,
  };
}

export function toMessageDto(message) {
  return {
    id: message.id,
    fromName: message.fromName,
    toRole: message.toRole,
    text: message.text,
    createdAt: message.createdAt,
  };
}

export function toBackupDto({ users, categories, products, images, invoices, items, messages, settings }) {
  return {
    version: BACKUP_VERSION,
    users: users.map((user) => ({ ...toUserDto(user), passwordHash: user.passwordHash })),
    categories: categories.map(({ id, name, partnerDiscount }) => ({ id, name, partnerDiscount })),
    settings: settings.map(({ id, lowStockThreshold }) => ({ id, lowStockThreshold })),
    messages: messages.map(toMessageDto),
    products: products.map((product) => ({
      id: product.id,
      sku: product.sku,
      barcode: product.barcode,
      name: product.name,
      categoryId: product.categoryId,
      badge: product.badge,
      price: toFixedMoney(product.price),
      oldPrice: toFixedMoney(product.oldPrice),
      stock: product.stock,
      createdAt: product.createdAt,
    })),
    images: images.map(({ id, productId, url, isMain }) => ({ id, productId, url, isMain })),
    invoices: invoices.map((invoice) => ({
      id: invoice.id,
      type: invoice.type,
      status: invoice.status,
      counterparty: invoice.counterparty,
      userId: invoice.userId,
      total: toFixedMoney(invoice.total),
      createdAt: invoice.createdAt,
    })),
    items: items.map((item) => ({
      id: item.id,
      invoiceId: item.invoiceId,
      productId: item.productId,
      qty: item.qty,
      price: toFixedMoney(item.price),
    })),
  };
}

// Settings and discounts are optional: copies made before they moved into the database lack them
export function fromBackupDto(backup) {
  const { users, categories, products, images, invoices, items, messages, settings } = normalizeBackup(backup);
  return {
    settings: settings?.map(({ id, lowStockThreshold }) => ({ id, lowStockThreshold })),
    users: users.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      passwordHash: user.passwordHash,
      role: user.role,
      companyName: user.companyName,
      active: Boolean(user.active),
      createdAt: fromDate(user.createdAt),
    })),
    categories: categories.map(({ id, name, partnerDiscount }) => ({ id, name, partnerDiscount })),
    products: products.map((product) => ({
      id: product.id,
      sku: product.sku,
      barcode: product.barcode,
      name: product.name,
      categoryId: product.categoryId,
      badge: product.badge,
      price: product.price,
      oldPrice: product.oldPrice,
      stock: product.stock,
      createdAt: fromDate(product.createdAt),
    })),
    images: images.map((image) => ({
      id: image.id,
      productId: image.productId,
      url: toRelativeUploadUrl(image.url),
      isMain: Boolean(image.isMain),
    })),
    invoices: invoices.map((invoice) => ({
      id: invoice.id,
      type: invoice.type,
      status: invoice.status,
      counterparty: invoice.counterparty,
      userId: invoice.userId,
      total: invoice.total,
      createdAt: fromDate(invoice.createdAt),
    })),
    items: items.map((item) => ({
      id: item.id,
      invoiceId: item.invoiceId,
      productId: item.productId,
      qty: item.qty,
      price: item.price,
    })),
    messages: messages.map((message) => ({
      id: message.id,
      fromName: message.fromName,
      toRole: message.toRole,
      text: message.text,
      createdAt: fromDate(message.createdAt),
    })),
  };
}
