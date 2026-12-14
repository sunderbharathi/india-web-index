// AI-readiness basics read from raw home page HTML (no JavaScript is run).

const attr = (tag, name) => {
  const m = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i').exec(tag);
  return m ? (m[1] ?? m[2] ?? m[3]).trim() : '';
};

export function pageSignals(html) {
  const jsonLd = [];
  const clean = html.replace(/<!--[\s\S]*?(?:-->|$)/g, '');
  const noScript = clean.replace(/<(script|style)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi, (_, tag, attrs, body) => {
    if (tag.toLowerCase() === 'script' && attr(attrs, 'type').toLowerCase() === 'application/ld+json') jsonLd.push(body);
    return '';
  });
  let jsonLdValid = 0;
  for (const body of jsonLd) {
    try { JSON.parse(body); jsonLdValid++; } catch { /* invalid block */ }
  }
  const metas = noScript.match(/<meta\b[^>]*>/gi) ?? [];
  return {
    title: /<title\b[^>]*>\s*[^<\s]/i.test(noScript),
    description: metas.some((t) => attr(t, 'name').toLowerCase() === 'description' && attr(t, 'content') !== ''),
    lang: attr(/<html\b[^>]*>/i.exec(noScript)?.[0] ?? '', 'lang'),
    structuredData: jsonLdValid > 0 || /<[a-z][^>]*\sitemscope\b/i.test(noScript),
    openGraph: metas.some((t) => attr(t, 'property').toLowerCase().startsWith('og:')),
  };
}
