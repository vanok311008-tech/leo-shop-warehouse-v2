import path from 'node:path';

const BACKEND_DIR = path.join(import.meta.dirname, '..', '..', '..');

export const STORAGE_DIR = process.env.STORAGE_DIR || BACKEND_DIR;
export const UPLOAD_DIR = path.join(STORAGE_DIR, 'uploads');
export const BACKUP_DIR = path.join(STORAGE_DIR, 'backups');
