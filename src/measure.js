// Measure one domain.
import { accessLevel, isAllowed, parseRobots, rulesFor } from './robots.js';
import { pageSignals } from './signals.js';
import { TOKEN } from './fetch.js';

export const AI_AGENTS = [
  'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User',
  'Google-Extended', 'PerplexityBot', 'CCBot', 'Applebot-Extended', 'Meta-ExternalAgent', 'Bytespider',
];

const isRedirect = (r) => r.status >= 300 && r.status < 400 && r.location;

async function follow(get, url, check = async () => true) {
  for (let hop = 0; hop <= 5; hop++) {
    if (!/^https?:/.test(url)) break;
    if (!(await check(url))) return { status: 0, text: '', type: '', skipped: true, url };
    const res = await get(url);
    if (!isRedirect(res)) return { ...res, url };
    try { url = new URL(res.location, url).href; }
    catch { break; } // a malformed Location header must not end the whole run
  }
  return { status: 0, text: '', type: '', url };
}

export async function measureDomain(domain, get) {
  const cache = new Map();
  // RFC 9309: 4xx means no restrictions; 5xx or unreachable means assume disallowed.
  // 429 is treated as unreachable too, to stay on the careful side.
  async function robotsOf(origin) {
    if (!cache.has(origin)) {
      const res = await follow(get, `${origin}/robots.txt`);
      const ok = res.status >= 200 && res.status < 300;
      const missing = res.status >= 400 && res.status < 500 && res.status !== 429;
      const usable = ok && !/text\/html/i.test(res.type);
      cache.set(origin, {
        state: usable ? 'found' : ok || missing ? 'missing' : 'unreachable',
        ...parseRobots(usable ? res.text : ''),
      });
    }
    return cache.get(origin);
  }
  const mayFetch = async (url) => {
    const u = new URL(url);
    const robots = await robotsOf(u.origin);
    return robots.state !== 'unreachable' && isAllowed(rulesFor(robots, TOKEN).rules, u.pathname + u.search);
  };

  const home = await follow(get, `https://${domain}/`, mayFetch);
  const origin = new URL(home.url).origin;
  const robots = await robotsOf(origin);
  const row = { domain, origin, robotsTxt: robots.state };
  for (const agent of AI_AGENTS) {
    const { level, source } = accessLevel(robots, agent);
    row[agent] = robots.state === 'unreachable' ? 'unknown' : level;
    row[`${agent} rule`] = source;
  }

  const fetched = home.status >= 200 && home.status < 300 && /html/i.test(home.type);
  row.homePage = fetched ? 'ok' : home.skipped ? 'skipped-robots' : `failed-${home.status}`;
  Object.assign(row, fetched ? pageSignals(home.text)
    : { title: '', description: '', lang: '', structuredData: '', openGraph: '' });

  // Sitemap: declared in robots.txt, otherwise try the conventional path.
  row.sitemap = robots.sitemaps.length ? 'robots.txt' : '';
  if (!row.sitemap) {
    const res = await follow(get, `${origin}/sitemap.xml`, mayFetch);
    const xml = res.status === 200 && /<(urlset|sitemapindex)\b/i.test(res.text);
    row.sitemap = xml ? '/sitemap.xml' : res.status === 0 ? 'unknown' : 'not-found';
  }
  return row;
}
