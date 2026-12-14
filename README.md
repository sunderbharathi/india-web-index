# India Web Index

An open method and tool for a monthly snapshot of how a list of Indian websites
treats AI crawlers, how ready its home pages are to be read by machines, and,
optionally, how fast they are for real users.

This repository holds the method, the code and a seed domain list. It contains
**no measured results about named organisations**. The demo uses invented sites.

Node 20+, no dependencies, Windows and Linux.

## Use

```sh
git clone https://github.com/sunderbharathi/india-web-index
cd india-web-index
npm test
npm run demo                 # offline, invented sites in examples/fixture
node src/cli.js              # live run over data/seed-domains.txt
node src/cli.js --domains my-list.txt --out results --delay 3000
node src/indic.js page.html notes.txt
```

Outputs are `index-DATE.csv` (one row per site) and `summary-DATE.md` (counts).
`out/` is ignored by git.

Field speed is added only if you set `CRUX_API_KEY` (a Chrome UX Report API key
you create yourself) in your environment. It is sent as a request header and is
not written to the outputs. Never commit it.

## Demo

From a real run of `npm run demo` (invented `.example` sites):

```text
open.example: robots.txt found, home page ok
mixed.example: robots.txt found, home page ok
closed.example: robots.txt found, home page skipped-robots
Wrote index-2026-12-14.csv and summary-2026-12-14.md to out
```

Part of the summary it wrote:

```text
| Token | Allowed | Partial | Blocked | Named in robots.txt |
|---|---|---|---|---|
| GPTBot | 1/3 | 0/3 | 2/3 | 1/3 |
| ClaudeBot | 1/3 | 1/3 | 1/3 | 1/3 |
| CCBot | 1/3 | 0/3 | 2/3 | 1/3 |

| Signal | Present |
|---|---|
| Title | 2/2 |
| Meta description | 1/2 |
| lang attribute | 1/2 |
| Structured data | 1/2 |
| Open Graph | 1/2 |
| Sitemap (all sites) | 2/3 |
```

Indic share of two of the demo pages:

```text
file,letters,indic_letters,indic_share,scripts
examples/fixture/open.example/index.html,37,17,0.459,Tamil:17
examples/fixture/mixed.example/index.html,21,0,0.000,
```

## Method

**Fetching.** One request at a time, 2 s apart by default (live runs refuse less
than 1 s), 15 s timeout, 2 MB cap per response. User agent:
`india-web-index/0.1 (+https://github.com/sunderbharathi/india-web-index)`.
Per site: `robots.txt`, the home page, and `/sitemap.xml` only if `robots.txt`
declares no sitemap. Redirects are followed one hop at a time (at most 5), and
the home page and sitemap are fetched only if the target's `robots.txt` allows
this tool.

**AI-crawler access** (RFC 9309 matching). Groups naming a token are merged;
`*` applies only if no group names it. The longest matching rule wins, and allow
wins a tie. `*` and `$` wildcards are supported. Tokens: GPTBot, OAI-SearchBot,
ChatGPT-User, ClaudeBot, Claude-SearchBot, Claude-User, Google-Extended,
PerplexityBot, CCBot, Applebot-Extended, Meta-ExternalAgent, Bytespider.

| Value | Meaning |
|---|---|
| `blocked` | `/` is disallowed and the applicable rules allow nothing |
| `partial` | some `Disallow` applies, but not a full block |
| `allowed` | no `Disallow` applies |
| `unknown` | `robots.txt` unreachable (network error, 5xx or 429) |

Each `TOKEN rule` column says whether the result came from a group that `named`
the token, from `*`, or from `none`. A 4xx `robots.txt`, or an HTML page served
in its place, counts as no rules. Google-Extended and Applebot-Extended are
control tokens for data use, not separate crawlers.

**AI-readiness basics**, from the home page HTML: non-empty `<title>`, meta
description, `lang` value, structured data (JSON-LD that parses, or microdata),
any Open Graph tag, and a sitemap. These are presence checks, not quality scores.

**Field speed**: CrUX API, phone, 75th percentile LCP, INP and CLS for the origin.

**Indic share**: the fraction of Unicode letters that belong to Devanagari,
Bengali, Gurmukhi, Gujarati, Oriya, Tamil, Telugu, Kannada, Malayalam, Ol Chiki
or Meetei Mayek. `.html` files have tags, scripts and styles removed first.

## Limits

- `robots.txt` states a wish. It does not show what a crawler does, or what a
  firewall or CDN blocks.
- `partial` covers everything from one private folder to nearly the whole site.
- Only the home page is read, with no JavaScript. Content added by scripts is
  missed, and other pages may differ.
- A site may answer differently by location, time or user agent. A failed fetch
  is a failed fetch, not evidence that something is absent.
- HTML is scanned with patterns, not a full parser. Pages are decoded as UTF-8.
- The seed list is small and hand picked. It is **not a ranking or a
  representative sample**, so results say nothing about "Indian websites" in
  general. The listed domains have not been verified by any run published here.
- Indic share is an estimate. It skips vowel signs and other combining marks,
  counts romanised Indian languages as non-Indic, leaves out Arabic-script
  languages such as Urdu, and identifies scripts, not languages.

Before publishing results about named sites, re-check them by hand and give the
run date.

## Licence

Code: [MIT](LICENSE). Data: [CC BY 4.0](LICENSE-DATA.md).
