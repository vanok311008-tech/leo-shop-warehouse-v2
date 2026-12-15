import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { isRestorableBackup } from '../../application/backup.js';

const MAX_BACKUP_BYTES = 20 * 1024 * 1024;

const limitBackupSize = bodyLimit({
  maxSize: MAX_BACKUP_BYTES,
  onError: (c) => c.json({ error: 'Файл резервної копії більший за 20 МБ' }, 413),
});

export function backupRoutes({ auth, repos, files }) {
  const adminOnly = [auth.requireAuth, auth.requireRole('admin')];
  const router = new Hono();

  router.post('/admin/backups', ...adminOnly, async (c) => {
    const tables = await repos.backups.dumpTables();
    const createdAt = new Date().toISOString();
    const fileName = `backup-${Date.now()}`;

    files.backups.write(fileName, JSON.stringify({ createdAt, ...tables }, null, 2), { withUploads: true });
    return c.json({ fileName, createdAt }, 201);
  });

  router.post('/admin/backups/upload', ...adminOnly, limitBackupSize, async (c) => {
    const backup = await c.req.json().catch(() => null);
    if (!isRestorableBackup(backup)) {
      return c.json({ error: 'Файл не є повною резервною копією, завантажити його неможливо' }, 400);
    }

    const createdAt = new Date().toISOString();
    const fileName = `backup-${Date.now()}`;
    files.backups.write(fileName, JSON.stringify(backup, null, 2), { withUploads: false });
    return c.json({ fileName, createdAt }, 201);
  });

  router.get('/admin/backups', ...adminOnly, (c) => c.json(files.backups.list().map((fileName) => ({ fileName }))));

  router.get('/admin/backups/:fileName', ...adminOnly, (c) => {
    const file = files.backups.read(c.req.param('fileName'));
    if (!file) return c.json({ error: 'Файл резервної копії не знайдено' }, 404);
    return new Response(file.content, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="${file.safeName}"`,
      },
    });
  });

  router.post('/admin/backups/:fileName/restore', ...adminOnly, async (c) => {
    const fileName = c.req.param('fileName');
    const file = files.backups.read(fileName);
    if (!file) return c.json({ error: 'Файл резервної копії не знайдено' }, 404);

    try {
      const backup = JSON.parse(file.content);
      if (!isRestorableBackup(backup)) {
        return c.json({ error: 'Резервна копія неповна, відновити її неможливо' }, 400);
      }
      await repos.backups.restoreTables(backup);
      files.backups.restoreUploads(fileName);
      return c.json({ fileName: file.safeName });
    } catch (err) {
      console.error('Restore error:', err.message);
      return c.json({ error: 'Не вдалося відновити резервну копію' }, 500);
    }
  });

  return router;
}
