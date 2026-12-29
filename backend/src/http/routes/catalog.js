import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { isProductId } from '../../application/createInvoice.js';
import { detectImageExtension, MAX_IMAGE_BYTES, MAX_UPLOAD_BYTES } from '../../application/productImage.js';
import { isBadge, parseProductInput } from '../../application/productInput.js';
import { withPartnerPrice } from '../../application/partnerPricing.js';
import { describeProductError } from '../../infrastructure/errors.js';

const limitUploadSize = bodyLimit({
  maxSize: MAX_UPLOAD_BYTES,
  onError: (c) => c.json({ error: 'Загальний розмір фото перевищує 25 МБ' }, 413),
});

export function catalogRoutes({ auth, repos, files }) {
  const { products, categories, settings } = repos;
  const { getOptionalUser, requireAuth, requireRole } = auth;
  const staffOnly = [requireAuth, requireRole('storekeeper', 'admin')];
  const router = new Hono();

  router.get('/categories', async (c) => c.json(await categories.listCategories()));

  router.get('/products', async (c) => {
    const q = String(c.req.query('q') || '').trim().toLowerCase();
    const category = String(c.req.query('category') || '').trim();
    const badge = String(c.req.query('badge') || '').trim();

    const found = await products.searchProducts({ q, category, badge });
    if (getOptionalUser(c)?.role !== 'partner') return c.json(found);

    const { partnerDiscounts } = await settings.getSettings();
    return c.json(found.map((product) => withPartnerPrice(product, partnerDiscounts)));
  });

  router.post('/products', ...staffOnly, async (c) => {
    const body = await c.req.json().catch(() => ({}));
    const { data, error } = parseProductInput(body);
    if (error) return c.json({ error }, 400);

    try {
      const id = await products.createProduct(data);
      return c.json(await products.findProductById(id), 201);
    } catch (err) {
      console.error('Product create error:', err.message);
      return c.json({ error: describeProductError(err) }, 400);
    }
  });

  router.patch('/products/:id/badge', ...staffOnly, async (c) => {
    const productId = Number(c.req.param('id'));
    const { badge } = (await c.req.json().catch(() => null)) || {};
    if (!isBadge(badge)) return c.json({ error: 'Невідома маркетингова мітка' }, 400);
    if (!isProductId(productId) || !(await products.productExists(productId))) {
      return c.json({ error: 'Товар не знайдено' }, 404);
    }

    await products.updateProductBadge(productId, badge);
    return c.json(await products.findProductById(productId));
  });

  router.post('/products/:id/images', ...staffOnly, limitUploadSize, async (c) => {
    const productId = Number(c.req.param('id'));
    if (!isProductId(productId) || !(await products.productExists(productId))) {
      return c.json({ error: 'Товар не знайдено' }, 404);
    }

    const formData = await c.req.formData().catch(() => null);
    if (!formData) return c.json({ error: 'Не вдалося прочитати надіслані файли' }, 400);

    const photoFiles = formData.getAll('photos').filter((f) => typeof f === 'object' && typeof f.arrayBuffer === 'function');
    if (!photoFiles.length) return c.json({ error: 'Не вибрано жодного фото' }, 400);

    if (photoFiles.some((file) => file.size > MAX_IMAGE_BYTES)) {
      return c.json({ error: 'Кожне фото має бути не більшим за 5 МБ' }, 413);
    }

    const photos = [];
    for (const file of photoFiles) {
      const buffer = Buffer.from(await file.arrayBuffer());
      const ext = detectImageExtension(buffer);
      if (!ext) return c.json({ error: 'Дозволені лише зображення JPEG, PNG, WEBP та GIF' }, 400);
      photos.push({ buffer, ext });
    }

    const savedUrls = [];
    for (const photo of photos) {
      const url = files.saveUpload(photo);
      await products.addProductImage(productId, url);
      savedUrls.push(url);
    }

    return c.json({ uploaded: savedUrls, images: await products.listImageUrls(productId) }, 201);
  });

  return router;
}
