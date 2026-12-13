import fs from 'node:fs';
import path from 'node:path';

const BACKUP_DIR = path.join(import.meta.dirname, '..', '..', '..', 'backups');

export function listBackupFiles() {
  if (!fs.existsSync(BACKUP_DIR)) return [];
  return fs.readdirSync(BACKUP_DIR).filter((f) => f.endsWith('.json')).sort().reverse();
}

export function writeBackupFile(fileName, content) {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  fs.writeFileSync(path.join(BACKUP_DIR, fileName), content);
}

export function readBackupFile(fileName) {
  const safeName = path.basename(fileName || '');
  const fullPath = path.join(BACKUP_DIR, safeName);
  if (!safeName.endsWith('.json') || !fs.existsSync(fullPath)) return null;
  return { safeName, content: fs.readFileSync(fullPath, 'utf8') };
}
