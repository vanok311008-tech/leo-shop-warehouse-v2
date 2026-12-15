import path from 'node:path';

const DIST = path.join(import.meta.dirname, 'dist');
const PORT = Number(process.env.PORT || 8080);
const INDEX = path.join(DIST, 'index.html');

const IMMUTABLE = 'public, max-age=31536000, immutable';
const REVALIDATE = 'no-cache';

function resolveFile(pathname) {
  try {
    const target = path.join(DIST, decodeURIComponent(pathname));
    return target.startsWith(DIST + path.sep) ? target : null;
  } catch {
    return null;
  }
}

Bun.serve({
  port: PORT,
  async fetch(request) {
    const { pathname } = new URL(request.url);
    const target = resolveFile(pathname);
    const file = target && pathname !== '/' ? Bun.file(target) : null;

    if (file && (await file.exists())) {
      const cacheControl = pathname.startsWith('/assets/') ? IMMUTABLE : REVALIDATE;
      return new Response(file, { headers: { 'Cache-Control': cacheControl } });
    }
    if (path.extname(pathname)) return new Response('Not found', { status: 404 });

    return new Response(Bun.file(INDEX), { headers: { 'Cache-Control': REVALIDATE } });
  },
});

console.log(`Frontend is served on port ${PORT}`);
