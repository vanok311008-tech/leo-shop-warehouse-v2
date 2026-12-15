import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export function createCatalogFiles({ catalogDir, imagesDir }) {
  function localImage(row) {
    const fileName = path.basename(row.local_image || '');
    const source = path.join(catalogDir, 'images', fileName);
    return fileName && fs.existsSync(source) ? { fileName, source } : null;
  }

  function photoHash(row) {
    const image = localImage(row);
    return image ? crypto.createHash('md5').update(fs.readFileSync(image.source)).digest('hex') : null;
  }

  function storedImageUrl(row) {
    const image = localImage(row);
    if (!image) return row.image_link;

    fs.mkdirSync(imagesDir, { recursive: true });
    const target = path.join(imagesDir, image.fileName);
    if (!fs.existsSync(target)) fs.copyFileSync(image.source, target);
    return `/uploads/catalog/${encodeURIComponent(image.fileName)}`;
  }

  return { photoHash, storedImageUrl };
}
