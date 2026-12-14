export function parseDomains(text) {
  const list = text.split(/\r?\n/).map((l) => l.replace(/#.*/, '').trim().toLowerCase()).filter(Boolean);
  const bad = list.find((d) => !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d));
  if (bad) throw new Error(`Not a bare domain name: ${bad}`);
  return [...new Set(list)];
}
