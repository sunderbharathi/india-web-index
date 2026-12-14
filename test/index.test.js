import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { cruxFor } from '../src/crux.js';
import { parseDomains } from '../src/domains.js';
import { politeFetcher } from '../src/fetch.js';
import { fixtureFetch } from '../src/fixture.js';
import { indicShare, stripHtml } from '../src/indic.js';
import { measureDomain } from '../src/measure.js';
import { toCsv, toMarkdown } from '../src/report.js';
import { accessLevel, isAllowed, parseRobots, rulesFor } from '../src/robots.js';
import { pageSignals } from '../src/signals.js';

const fixtures = fileURLToPath(new URL('../examples/fixture', import.meta.url));

test('named groups are merged and replace the * group', () => {
  const r = parseRobots('User-agent: *\nDisallow: /\n\nUser-agent: gptbot\nDisallow: /a\n\nUser-agent: GPTBot\nDisallow: /b\n');
  assert.equal(rulesFor(r, 'GPTBot').rules.length, 2);
  assert.equal(accessLevel(r, 'GPTBot').level, 'partial');
  assert.deepEqual(accessLevel(r, 'CCBot'), { level: 'blocked', source: '*' });
});

test('consecutive user-agent lines share rules across blank and sitemap lines', () => {
  const r = parseRobots('﻿User-agent: GPTBot\r\n\r\nSitemap: https://x.example/s.xml\r\nUser-agent: CCBot # c\r\nDisallow: /\r\n');
  assert.equal(accessLevel(r, 'GPTBot').level, 'blocked');
  assert.equal(accessLevel(r, 'CCBot').level, 'blocked');
  assert.equal(accessLevel(r, 'ClaudeBot').source, 'none');
  assert.equal(r.sitemaps.length, 1);
});

test('longest match, ties, wildcards and end anchor', () => {
  const rules = parseRobots('User-agent: *\nDisallow: /p\nAllow: /p/ok\nDisallow: /*.pdf$\nDisallow: /t\nAllow: /t\n').groups[0].rules;
  assert.equal(isAllowed(rules, '/p/no'), false);
  assert.equal(isAllowed(rules, '/p/ok/1'), true);
  assert.equal(isAllowed(rules, '/a/b.pdf'), false);
  assert.equal(isAllowed(rules, '/a/b.pdf?x'), true);
  assert.equal(isAllowed(rules, '/t'), true);
});

test('empty Disallow allows everything', () => {
  assert.equal(accessLevel(parseRobots('User-agent: *\nDisallow:\n'), 'GPTBot').level, 'allowed');
});

test('page signals ignore comments and reject broken JSON-LD', () => {
  const s = pageSignals('<html lang=en><!-- <title>x</title> --><script type="application/ld+json">{bad</script>');
  assert.deepEqual(s, { title: false, description: false, lang: 'en', structuredData: false, openGraph: false });
});

test('fixture run end to end', async () => {
  const get = politeFetcher({ delay: 0, fetchImpl: fixtureFetch(fixtures) });
  const rows = [];
  for (const d of parseDomains(await readFile(`${fixtures}/domains.txt`, 'utf8'))) rows.push(await measureDomain(d, get));
  const [open, mixed, closed] = rows;
  assert.equal(open.structuredData, true);
  assert.equal(open.sitemap, 'robots.txt');
  assert.equal(mixed.GPTBot, 'blocked');
  assert.equal(mixed.ClaudeBot, 'partial');
  assert.equal(mixed.sitemap, '/sitemap.xml');
  assert.equal(closed.homePage, 'skipped-robots');
  assert.equal(closed.title, '');
  assert.match(toMarkdown(rows, '2000-01-01'), /\| GPTBot \| 1\/3 \| 0\/3 \| 2\/3 \| 1\/3 \|/);
});

test('robots.txt server error: home page is not fetched and access is unknown', async () => {
  const seen = [];
  const get = async (url) => (seen.push(url), { status: 503, type: '', text: '', location: null });
  const row = await measureDomain('down.example', get);
  assert.equal(row.robotsTxt, 'unreachable');
  assert.equal(row.GPTBot, 'unknown');
  assert.deepEqual(seen, ['https://down.example/robots.txt']);
});

test('robots.txt is checked on the redirect target', async () => {
  const seen = [];
  const get = async (url) => {
    seen.push(url);
    if (url === 'https://a.example/') return { status: 301, location: 'https://b.example/', text: '', type: '' };
    if (url === 'https://b.example/robots.txt') return { status: 200, type: 'text/plain', text: 'User-agent: *\nDisallow: /', location: null };
    return { status: 404, type: '', text: '', location: null };
  };
  assert.equal((await measureDomain('a.example', get)).homePage, 'skipped-robots');
  assert.ok(!seen.includes('https://b.example/'));
});

test('requests run one at a time', async () => {
  let active = 0;
  let peak = 0;
  const get = politeFetcher({
    delay: 0,
    fetchImpl: async () => {
      peak = Math.max(peak, ++active);
      await new Promise((r) => setImmediate(r));
      active--;
      return new Response('ok');
    },
  });
  await Promise.all([get('https://a.example'), get('https://b.example')]);
  assert.equal(peak, 1);
});

test('CrUX key is sent in a header, not the URL', async () => {
  const out = await cruxFor('https://a.example', 'dummy', async (url, init) => {
    assert.ok(!url.includes('dummy'));
    assert.equal(init.headers['x-goog-api-key'], 'dummy');
    return Response.json({ record: { metrics: { largest_contentful_paint: { percentiles: { p75: 1 } } } } });
  });
  assert.equal(out.lcpMs, 1);
});

test('CSV quoting and formula guard', () => {
  assert.equal(toCsv([{ a: '=1', b: 'x,"y' }]), `a,b\n'=1,"x,""y"\n`);
});

test('domain list rejects URLs', () => {
  assert.throws(() => parseDomains('https://a.example/x'));
});

test('Indic share counts letters only', () => {
  assert.equal(indicShare('தமிழ் ab 12 !').indic, 3);
  assert.equal(indicShare('123').share, null);
  assert.equal(indicShare(stripHtml('<p class="x">हिन्दी</p>')).share, 1);
});
