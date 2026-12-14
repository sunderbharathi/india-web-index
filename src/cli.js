#!/usr/bin/env node
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { cruxFor } from './crux.js';
import { parseDomains } from './domains.js';
import { politeFetcher } from './fetch.js';
import { fixtureFetch } from './fixture.js';
import { measureDomain } from './measure.js';
import { toCsv, toMarkdown } from './report.js';

const { values } = parseArgs({
  options: {
    domains: { type: 'string', default: 'data/seed-domains.txt' },
    out: { type: 'string', default: 'out' },
    delay: { type: 'string', default: '2000' },
    fixture: { type: 'string' },
  },
});
const delay = Number(values.delay);
if (!(delay >= 0) || (!values.fixture && delay < 1000)) throw new Error('--delay must be at least 1000 ms for live runs');

const domains = parseDomains(await readFile(values.domains, 'utf8'));
const get = politeFetcher({ delay, fetchImpl: values.fixture ? fixtureFetch(values.fixture) : fetch });
const key = values.fixture ? undefined : process.env.CRUX_API_KEY;
const rows = [];
for (const domain of domains) {
  const row = await measureDomain(domain, get);
  if (key) Object.assign(row, await cruxFor(row.origin, key));
  rows.push(row);
  console.log(`${domain}: robots.txt ${row.robotsTxt}, home page ${row.homePage}`);
}
const date = new Date().toISOString().slice(0, 10);
await mkdir(values.out, { recursive: true });
await writeFile(join(values.out, `index-${date}.csv`), toCsv(rows));
await writeFile(join(values.out, `summary-${date}.md`), toMarkdown(rows, date));
console.log(`Wrote index-${date}.csv and summary-${date}.md to ${values.out}`);
