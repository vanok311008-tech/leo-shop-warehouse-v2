import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

export const UPLOAD_DIR = path.join(import.meta.dirname, '..', '..', '..', 'uploads');

export function saveUpload({ buffer, ext }) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const fileName = `${Date.now()}-${randomUUID()}${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, fileName), buffer);
  return `/uploads/${fileName}`;
}
