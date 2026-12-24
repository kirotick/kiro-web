// Cloudflare Pages build step for kiro-web: writes web/site/_headers and web/site/_redirects from netlify.toml,
// so the security headers and redirects stay in ONE place (netlify.toml) and both hosts serve the same rules.
// Usage: node tools/fetch-pos.mjs && node tools/cf-pages.mjs   (Cloudflare Pages build command)
//        node tools/cf-pages.mjs --check                        (CI: parse and convert, write nothing)
// The two files are made at build time only; they are not committed (see .gitignore).
//
// Cloudflare differences handled here:
// 1. Cloudflare serves /pricing.html at /pricing ("pretty URLs") and redirects the .html address there, so each
//    *.html rule is also written for the address without .html (and /index.html for /).
// 2. Cloudflare ADDS headers from every matching rule (Netlify lets the more specific rule win). A page rule that
//    sets a header the catch-all "/*" also sets first detaches it with "! Name", so each page gets one policy.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const check = process.argv.includes('--check');

export function parseNetlifyToml(text) {
  const headers = [], redirects = [];
  let cur = null, section = null;
  text.split('\n').forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith('#')) return;
    if (line === '[[headers]]') { cur = { for: null, values: [] }; headers.push(cur); section = 'headers'; return; }
    if (line === '[headers.values]') { if (section !== 'headers') throw new Error(`line ${i + 1}: [headers.values] outside [[headers]]`); section = 'values'; return; }
    if (line === '[[redirects]]') { cur = {}; redirects.push(cur); section = 'redirects'; return; }
    if (line.startsWith('[')) { section = 'other'; return; } // [build], [build.environment], [build.processing]
    const m = line.match(/^([A-Za-z0-9_-]+)\s*=\s*(.+)$/);
    if (!m) throw new Error(`line ${i + 1}: cannot read "${line}"`);
    const [, key, rawVal] = m;
    const str = rawVal.match(/^"((?:[^"\\]|\\.)*)"$/);
    const val = str ? str[1].replace(/\\"/g, '"').replace(/\\\\/g, '\\') : rawVal;
    if (section === 'headers') { if (key !== 'for') throw new Error(`line ${i + 1}: unknown headers key ${key}`); cur.for = val; }
    else if (section === 'values') cur.values.push([key, val]);
    else if (section === 'redirects') {
      if (!['from', 'to', 'status', 'force'].includes(key)) throw new Error(`line ${i + 1}: unknown redirects key ${key}`);
      cur[key] = val;
    }
  });
  for (const h of headers) if (!h.for || !h.values.length) throw new Error(`a [[headers]] block has no "for" or no values`);
  for (const r of redirects) if (!r.from || !r.to) throw new Error(`a [[redirects]] block has no "from" or "to"`);
  return { headers, redirects };
}

export function toCloudflare({ headers, redirects }) {
  const catchAll = new Set(headers.filter((h) => h.for === '/*').flatMap((h) => h.values.map(([k]) => k.toLowerCase())));
  const out = [];
  const seen = new Set();
  // Cloudflare applies rules in file order and "!" only removes what an EARLIER rule added, so "/*" goes first.
  const ordered = [...headers.filter((h) => h.for === '/*'), ...headers.filter((h) => h.for !== '/*')];
  for (const h of ordered) {
    const paths = [h.for];
    if (h.for === '/index.html') paths.push('/index');
    else if (h.for.endsWith('.html')) paths.push(h.for.slice(0, -5));
    for (const p of paths) {
      if (seen.has(p)) throw new Error(`two [[headers]] blocks for ${p}`);
      seen.add(p);
      out.push(p);
      for (const [k, v] of h.values) {
        if (p !== '/*' && catchAll.has(k.toLowerCase())) out.push(`  ! ${k}`);
        out.push(`  ${k}: ${v}`);
      }
      out.push('');
    }
  }
  const redir = redirects.map((r) => `${r.from} ${r.to} ${r.status || 301}`);
  return { headersFile: out.join('\n'), redirectsFile: redir.join('\n') + '\n' };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const parsed = parseNetlifyToml(fs.readFileSync(path.join(root, 'netlify.toml'), 'utf8'));
  const { headersFile, redirectsFile } = toCloudflare(parsed);
  const rules = headersFile.split('\n').filter((l) => l && !l.startsWith(' ')).length;
  if (rules > 100) { console.error(`Cloudflare allows 100 header rules; this makes ${rules}`); process.exit(1); }
  if (check) { console.log(`OK: ${parsed.headers.length} header blocks -> ${rules} Cloudflare rules, ${parsed.redirects.length} redirects`); }
  else {
    fs.writeFileSync(path.join(root, 'web/site/_headers'), headersFile);
    fs.writeFileSync(path.join(root, 'web/site/_redirects'), redirectsFile);
    console.log(`Wrote web/site/_headers (${rules} rules) and web/site/_redirects (${parsed.redirects.length})`);
  }
}
