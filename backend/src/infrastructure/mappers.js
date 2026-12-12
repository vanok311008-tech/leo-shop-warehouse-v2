const toMoney = (value) => (value === null ? null : Number(value));
const toFixedMoney = (value) => (value === null ? null : value.toFixed(2));
const toFlag = (value) => (value ? 1 : 0);

function toProductDto(product) {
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

function toInvoiceDto(invoice) {
  return {
    ...toInvoiceRow(invoice),
    total: toMoney(invoice.total),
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

function toUserDto(user) {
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

function toMessageDto(message) {
  return {
    id: message.id,
    from_name: message.fromName,
    to_role: message.toRole,
    text: message.text,
    created_at: message.createdAt,
  };
}

function toBackupDto({ products, images, invoices, items }) {
  return {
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

module.exports = { toProductDto, toInvoiceDto, toUserDto, toMessageDto, toBackupDto };
