import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { isProductId } from '../../application/createInvoice.js';
import { detectImageExtension, MAX_IMAGE_BYTES, MAX_UPLOAD_BYTES } from '../../application/productImage.js';
import { parseProductInput } from '../../application/productInput.js';
import { withPartnerPrice } from '../../application/partnerPricing.js';
import { describeProductError } from '../../infrastructure/errors.js';
import * as categories from '../../infrastructure/repositories/categories.js';
import * as products from '../../infrastructure/repositories/products.js';
import { saveUpload } from '../../infrastructure/storage/uploadFiles.js';

const DEFAULT_IMAGE = 'https://placehold.co/600x600/f4f6f8/82b53f?text=Leo+Shop+Product';

const limitUploadSize = bodyLimit({
  maxSize: MAX_UPLOAD_BYTES,
  onError: (c) => c.json({ error: 'Upload is larger than 25 MB' }, 413),
});

export function catalogRoutes({ auth, settings }) {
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
      const id = await products.createProduct(data, DEFAULT_IMAGE);
      const { sku, barcode, name } = data;

      return c.json({ id, sku, barcode, name, images: [DEFAULT_IMAGE] }, 201);
    } catch (err) {
      console.error('Product create error:', err.message);
      return c.json({ error: describeProductError(err) }, 400);
    }
  });

  router.post('/products/:id/images', ...staffOnly, limitUploadSize, async (c) => {
    const productId = Number(c.req.param('id'));
    if (!isProductId(productId) || !(await products.productExists(productId))) {
      return c.json({ error: 'Product not found' }, 404);
    }

    const formData = await c.req.formData().catch(() => null);
    if (!formData) return c.json({ error: 'Invalid multipart form data' }, 400);

    const files = formData.getAll('photos').filter((f) => typeof f === 'object' && typeof f.arrayBuffer === 'function');
    if (!files.length) return c.json({ error: 'No photos uploaded (field name: photos)' }, 400);

    if (files.some((file) => file.size > MAX_IMAGE_BYTES)) {
      return c.json({ error: 'Each photo must be at most 5 MB' }, 413);
    }

    const photos = [];
    for (const file of files) {
      const buffer = Buffer.from(await file.arrayBuffer());
      const ext = detectImageExtension(buffer);
      if (!ext) return c.json({ error: 'Only JPEG, PNG, WEBP and GIF images are allowed' }, 400);
      photos.push({ buffer, ext });
    }

    const savedUrls = [];
    for (const photo of photos) {
      const url = saveUpload(photo);
      await products.addProductImage(productId, url);
      savedUrls.push(url);
    }

    return c.json({ uploaded: savedUrls, images: await products.listImageUrls(productId) }, 201);
  });

  return router;
}
