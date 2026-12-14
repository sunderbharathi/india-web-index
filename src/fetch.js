// Polite fetching: generic user agent, one request at a time, delay, timeout, size cap.
import { setTimeout as sleep } from 'node:timers/promises';

export const TOKEN = 'india-web-index';
export const USER_AGENT = `${TOKEN}/0.1 (+https://github.com/sunderbharathi/india-web-index)`;

export function politeFetcher({ delay = 2000, timeout = 15000, maxBytes = 2_000_000, fetchImpl = fetch } = {}) {
  let queue = Promise.resolve();
  let first = true;
  async function get(url) {
    if (!first) await sleep(delay);
    first = false;
    try {
      // Redirects are returned to the caller so robots.txt is checked for each hop.
      const res = await fetchImpl(url, {
        redirect: 'manual',
        signal: AbortSignal.timeout(timeout),
        headers: { 'user-agent': USER_AGENT },
      });
      const chunks = [];
      let size = 0;
      for await (const chunk of res.body ?? []) {
        chunks.push(chunk);
        if ((size += chunk.length) >= maxBytes) break;
      }
      return {
        status: res.status,
        type: res.headers.get('content-type') ?? '',
        location: res.headers.get('location'),
        text: Buffer.concat(chunks).subarray(0, maxBytes).toString('utf8'),
      };
    } catch (err) {
      return { status: 0, type: '', location: null, text: '', error: err.name };
    }
  }
  return (url) => (queue = queue.then(() => get(url)));
}
