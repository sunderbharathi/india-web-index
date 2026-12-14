import { AI_AGENTS } from './measure.js';

function cell(value) {
  let s = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // no spreadsheet formulas from remote text
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

export function toCsv(rows) {
  if (!rows.length) return '';
  const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  return [keys, ...rows.map((r) => keys.map((k) => r[k]))].map((r) => r.map(cell).join(',')).join('\n') + '\n';
}

export function toMarkdown(rows, date) {
  const count = (list, test) => `${list.filter(test).length}/${list.length}`;
  const known = rows.filter((r) => r.robotsTxt !== 'unreachable');
  const pages = rows.filter((r) => r.homePage === 'ok');
  return [
    `# India Web Index run, ${date}`,
    '',
    `Sites in list: ${rows.length}. robots.txt readable or absent: ${known.length}. Home page read: ${pages.length}.`,
    '',
    '## AI-crawler access (robots.txt, sites with a known result)',
    '',
    '| Token | Allowed | Partial | Blocked | Named in robots.txt |',
    '|---|---|---|---|---|',
    ...AI_AGENTS.map((a) => `| ${a} | ${count(known, (r) => r[a] === 'allowed')} | ${count(known, (r) => r[a] === 'partial')} | ${count(known, (r) => r[a] === 'blocked')} | ${count(known, (r) => r[`${a} rule`] === 'named')} |`),
    '',
    '## AI-readiness basics (home pages read)',
    '',
    '| Signal | Present |',
    '|---|---|',
    ...[['title', 'Title'], ['description', 'Meta description'], ['lang', 'lang attribute'], ['structuredData', 'Structured data'], ['openGraph', 'Open Graph']]
      .map(([k, label]) => `| ${label} | ${count(pages, (r) => r[k])} |`),
    `| Sitemap (all sites) | ${count(rows, (r) => r.sitemap === 'robots.txt' || r.sitemap === '/sitemap.xml')} |`,
    '',
  ].join('\n');
}
