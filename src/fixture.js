// Offline stand-in for fetch: https://<host>/<path> reads <dir>/<host>/<path>.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export function fixtureFetch(dir) {
  return async (url) => {
    const { hostname, pathname } = new URL(url);
    const file = pathname === '/' ? 'index.html' : pathname.slice(1);
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(hostname) || !/^[a-z0-9-]+\.[a-z]+$/i.test(file)) {
      return new Response('', { status: 404 });
    }
    try {
      const type = file.endsWith('.html') ? 'text/html' : file.endsWith('.xml') ? 'application/xml' : 'text/plain';
      return new Response(await readFile(join(dir, hostname, file)), { headers: { 'content-type': type } });
    } catch {
      return new Response('', { status: 404 });
    }
  };
}
