import { Hono } from 'hono';
import { isRestorableBackup } from '../../application/backup.js';
import * as backups from '../../infrastructure/repositories/backups.js';
import { listBackupFiles, readBackupFile, writeBackupFile } from '../../infrastructure/storage/backupFiles.js';

export function backupRoutes({ auth }) {
  const adminOnly = [auth.requireAuth, auth.requireRole('admin')];
  const router = new Hono();

  router.post('/admin/backups', ...adminOnly, async (c) => {
    const tables = await backups.dumpTables();
    const createdAt = new Date().toISOString();
    const fileName = `backup-${Date.now()}.json`;

    writeBackupFile(fileName, JSON.stringify({ createdAt, ...tables }, null, 2));
    return c.json({ fileName, createdAt }, 201);
  });

  router.get('/admin/backups', ...adminOnly, (c) => c.json(listBackupFiles().map((fileName) => ({ fileName }))));

  router.get('/admin/backups/:fileName', ...adminOnly, (c) => {
    const file = readBackupFile(c.req.param('fileName'));
    if (!file) return c.json({ error: 'Backup file not found' }, 404);
    return new Response(file.content, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="${file.safeName}"`,
      },
    });
  });

  router.post('/admin/backups/:fileName/restore', ...adminOnly, async (c) => {
    const file = readBackupFile(c.req.param('fileName'));
    if (!file) return c.json({ error: 'Backup file not found' }, 404);

    try {
      const backup = JSON.parse(file.content);
      if (!isRestorableBackup(backup)) {
        return c.json({ error: 'This backup is incomplete and cannot be restored' }, 400);
      }
      await backups.restoreTables(backup);
      return c.json({ fileName: file.safeName });
    } catch (err) {
      console.error('Restore error:', err.message);
      return c.json({ error: 'Failed to restore backup' }, 500);
    }
  });

  return router;
}
