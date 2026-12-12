const BACKUP_VERSION = 2;
const BACKUP_TABLES = ['users', 'categories', 'products', 'images', 'invoices', 'items', 'messages'];

const isRestorableBackup = (data) =>
  data?.version === BACKUP_VERSION && BACKUP_TABLES.every((table) => Array.isArray(data[table]));

module.exports = { BACKUP_VERSION, isRestorableBackup };
