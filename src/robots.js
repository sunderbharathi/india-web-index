// robots.txt parsing and matching, following RFC 9309.

export function parseRobots(text) {
  const groups = [];
  const sitemaps = [];
  let group = null;
  let collectingAgents = false;
  for (const raw of text.replace(/^﻿/, '').split(/\r\n|\r|\n/)) {
    const m = /^\s*([A-Za-z-]+)\s*:(.*)$/.exec(raw.replace(/#.*/, ''));
    if (!m) continue;
    const key = m[1].toLowerCase();
    const value = m[2].trim();
    if (key === 'user-agent') {
      if (!collectingAgents) groups.push((group = { agents: [], rules: [] }));
      group.agents.push(value.toLowerCase());
      collectingAgents = true;
    } else if (key === 'allow' || key === 'disallow') {
      collectingAgents = false;
      if (group && value) group.rules.push({ allow: key === 'allow', path: value });
    } else if (key === 'sitemap' && value) {
      sitemaps.push(value); // not part of any group
    }
  }
  return { groups, sitemaps };
}

/** All groups naming the token are merged; "*" applies only when none does. */
export function rulesFor(robots, token) {
  const pick = (name) => robots.groups.filter((g) => g.agents.includes(name));
  let matched = pick(token.toLowerCase());
  let source = 'named';
  if (!matched.length) [matched, source] = [pick('*'), '*'];
  if (!matched.length) source = 'none';
  return { source, rules: matched.flatMap((g) => g.rules) };
}

// Wildcard match without regex, so a hostile pattern cannot cause backtracking.
function matches(pattern, path) {
  const anchored = pattern.endsWith('$');
  const parts = (anchored ? pattern.slice(0, -1) : pattern).split('*');
  if (!path.startsWith(parts[0])) return false;
  let pos = parts[0].length;
  if (parts.length === 1) return !anchored || pos === path.length;
  const last = anchored ? parts.pop() : null;
  for (const part of parts.slice(1)) {
    const at = path.indexOf(part, pos);
    if (at < 0) return false;
    pos = at + part.length;
  }
  return last === null || (path.length - last.length >= pos && path.endsWith(last));
}

/** Longest matching rule wins; on a tie, allow wins. */
export function isAllowed(rules, path) {
  let best = null;
  for (const r of rules) {
    if (!matches(r.path, path)) continue;
    if (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow)) best = r;
  }
  return best ? best.allow : true;
}

/** "allowed" | "partial" | "blocked" for one crawler token. */
export function accessLevel(robots, token) {
  const { source, rules } = rulesFor(robots, token);
  let level = rules.some((r) => !r.allow) ? 'partial' : 'allowed';
  if (!isAllowed(rules, '/') && !rules.some((r) => r.allow)) level = 'blocked';
  return { level, source };
}
