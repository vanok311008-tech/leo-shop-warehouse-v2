import { Hono } from 'hono';

const DAY_SECONDS = 86400;

function decodePath(path) {
  try {
    return decodeURIComponent(path);
  } catch {
    return null;
  }
}

export function uploadRoutes({ files }) {
  return new Hono().get('/uploads/*', (c) => {
    const relativePath = decodePath(c.req.path.replace(/^\/uploads\//, ''));
    const file = relativePath && files.readUpload(relativePath);
    if (!file) return c.notFound();

    return new Response(file.content, {
      headers: {
        'Content-Type': file.contentType,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': `public, max-age=${DAY_SECONDS}`,
      },
    });
  });
}
