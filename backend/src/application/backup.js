import { upgradeBackupV2 } from './backupLegacy.js';

export const BACKUP_VERSION = 3;
const LEGACY_VERSION = 2;
const BACKUP_TABLES = ['users', 'categories', 'products', 'images', 'invoices', 'items', 'messages'];

export const isRestorableBackup = (data) =>
  (data?.version === BACKUP_VERSION || data?.version === LEGACY_VERSION) &&
  BACKUP_TABLES.every((table) => Array.isArray(data[table]));

export const normalizeBackup = (data) => (data.version === LEGACY_VERSION ? upgradeBackupV2(data) : data);
