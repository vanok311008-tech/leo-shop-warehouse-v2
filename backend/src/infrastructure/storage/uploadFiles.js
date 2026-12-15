import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { UPLOAD_DIR } from './paths.js';

const CONTENT_TYPES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif' };

export function saveUpload({ buffer, ext }) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const fileName = `${Date.now()}-${randomUUID()}${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, fileName), buffer);
  return `/uploads/${fileName}`;
}

export function readUpload(relativePath) {
  const contentType = CONTENT_TYPES[path.extname(relativePath).toLowerCase()];
  const fullPath = path.resolve(UPLOAD_DIR, relativePath);
  const isInside = fullPath.startsWith(path.resolve(UPLOAD_DIR) + path.sep);
  if (!contentType || !isInside || !fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) return null;
  return { content: fs.readFileSync(fullPath), contentType };
}
