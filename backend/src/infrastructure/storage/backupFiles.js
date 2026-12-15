import fs from 'node:fs';
import path from 'node:path';
import { BACKUP_DIR, UPLOAD_DIR } from './paths.js';

const DATA_FILE = 'data.json';
const PHOTOS_DIR = 'uploads';

const isCopyDir = (name) => fs.existsSync(path.join(BACKUP_DIR, name, DATA_FILE));
const isLegacyFile = (name) => name.endsWith('.json') && fs.statSync(path.join(BACKUP_DIR, name)).isFile();

export function listBackupFiles() {
  if (!fs.existsSync(BACKUP_DIR)) return [];
  return fs
    .readdirSync(BACKUP_DIR)
    .filter((name) => isCopyDir(name) || isLegacyFile(name))
    .sort()
    .reverse();
}

export function writeBackupFile(name, content, { withUploads }) {
  const dir = path.join(BACKUP_DIR, name);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, DATA_FILE), content, { mode: 0o600 });
  if (withUploads && fs.existsSync(UPLOAD_DIR)) {
    fs.cpSync(UPLOAD_DIR, path.join(dir, PHOTOS_DIR), { recursive: true });
  }
}

export function readBackupFile(fileName) {
  const safeName = path.basename(fileName || '');
  if (!safeName || !fs.existsSync(path.join(BACKUP_DIR, safeName))) return null;

  if (isCopyDir(safeName)) {
    return { safeName: `${safeName}.json`, content: fs.readFileSync(path.join(BACKUP_DIR, safeName, DATA_FILE), 'utf8') };
  }
  if (!isLegacyFile(safeName)) return null;
  return { safeName, content: fs.readFileSync(path.join(BACKUP_DIR, safeName), 'utf8') };
}

export function restoreUploadFiles(fileName) {
  const photos = path.join(BACKUP_DIR, path.basename(fileName || ''), PHOTOS_DIR);
  if (!fs.existsSync(photos)) return;
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  fs.cpSync(photos, UPLOAD_DIR, { recursive: true });
}
