// Builds website v3 from web/src/v3 into web/site.
//   node tools/build-v3.mjs          build (TypeScript from node_modules/.bin/tsc, $TSC or /opt/node-tools)
//   node tools/build-v3.mjs --check  fail if the committed files are not what the sources produce (CI runs this)
//
// What it does:
//   1. CSS: the numbered files in web/src/v3/css joined into web/site/assets/v3/kiro.css (one request).
//   2. JS: TypeScript (strict) compiled to web/site/assets/v3/js.
//   3. Pages: every web/src/v3/pages/<name>.html becomes web/site/<name>.html =
//        partials/head.html + partials/header.html + the page + partials/footer.html
//      A page starts with a small header block:  <!-- title: … / description: … / theme: bill|kot|upi|gst / path: … -->
//      "%%INCLUDE name%%" inserts partials/name.html. A JSON-LD <script> at the top of a page moves into <head>.
//      The menu link for the current page gets aria-current="page".
//   4. Version stamps (?v=<fingerprint>) so browsers fetch new files after every change.
// The website itself loads no outside code; TypeScript is only used here, at build time.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'web/src/v3');
const site = path.join(root, 'web/site');
const out = path.join(site, 'assets/v3');
const check = process.argv.includes('--check');
const read = (p) => fs.readFileSync(p, 'utf8');
const hash = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 10);

function tscBin() {
  for (const c of [process.env.TSC, path.join(root, 'node_modules/.bin/tsc'), '/opt/node-tools/node_modules/.bin/tsc']) if (c && fs.existsSync(c)) return c;
  return null;
}

// 1. CSS
const cssFiles = fs.readdirSync(path.join(src, 'css')).filter((f) => f.endsWith('.css')).sort();
const css = '/* KIRO website v3. Built from web/src/v3/css by tools/build-v3.mjs. Do not edit here. */\n' +
  cssFiles.map((f) => `/* ---- ${f} ---- */\n` + read(path.join(src, 'css', f)).trim() + '\n').join('\n');

// 2. JS
const jsDir = path.join(out, 'js');
if (!check) {
  const tsc = tscBin();
  if (tsc) execFileSync(tsc, ['-p', path.join(src, 'tsconfig.json')], { stdio: 'inherit' });
  else console.log('TypeScript not found: keeping the committed JavaScript.');
}
const jsAll = fs.readdirSync(jsDir).filter((f) => f.endsWith('.js')).sort().map((f) => read(path.join(jsDir, f))).join('\n');
const art = read(path.join(src, 'art/art.svg'));
const cssHash = hash(css), jsHash = hash(jsAll);

// 3. Pages
// Stamps and one-object pictures from web/src/v3/art/art.svg (copied to assets/v3/art.svg).
const ART_IDS = ['biryani', 'chai', 'bar', 'laddu', 'delivery', 'dosa', 'receipt', 'ticket', 'phone', 'book', 'basket', 'chat', 'lock'];
function stamp(id, name, value, href, tilt) {
  if (!ART_IDS.includes(id)) throw new Error('unknown art: ' + id);
  const tag = href ? 'a' : 'div';
  const link = href ? ` href="${href}"` : ' aria-hidden="true"';
  return `<${tag} class="stamp stamp-tilt-${tilt || 'l'}"${link}><span class="stamp-paper"><svg viewBox="0 0 200 200" aria-hidden="true"><use href="assets/v3/art.svg#${id}"/></svg>` +
    `<span class="stamp-cap"><span class="stamp-name">${name}</span><span class="stamp-val">${value}</span></span></span></${tag}>`;
}
function pageArt(spec) {
  if (!spec) return '';
  const [id, name, value] = spec.split('|').map((x) => x.trim());
  if (id === 'receipt') return '<div class="page-object" aria-hidden="true"><svg viewBox="0 0 200 260"><use href="assets/v3/art.svg#receipt"/></svg></div>';
  return '<div class="page-art">' + stamp(id, name, value, null, 'r') + '</div>';
}
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const partial = (name) => read(path.join(src, 'partials', name + '.html'));
function buildPage(file) {
  let body = virtual[file] ?? read(path.join(src, 'pages', file));
  const fm = body.match(/^<!--\n([\s\S]*?)\n-->\n/);
  if (!fm) throw new Error(file + ': missing the <!-- title / description / theme / path --> block');
  const meta = Object.fromEntries(fm[1].split('\n').map((l) => { const i = l.indexOf(':'); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
  for (const k of ['title', 'description', 'theme']) if (!meta[k]) throw new Error(`${file}: "${k}" is missing`);
  if (!['bill', 'kot', 'upi', 'gst'].includes(meta.theme)) throw new Error(`${file}: theme must be bill, kot, upi or gst`);
  body = body.slice(fm[0].length);
  let jsonld = '';
  const ld = body.match(/^<script type="application\/ld\+json">[\s\S]*?<\/script>\n/);
  if (ld) { jsonld = ld[0]; body = body.slice(ld[0].length); }
  body = body.replace(/^[ \t]*%%INCLUDE ([a-z-]+)%%\n?/gm, (_, n) => partial(n));
  body = body.replace('%%PAGEART%%', pageArt(meta.art));
  body = body.replace('%%COUNTRIES%%', () => countryCards());
  body = body.replace('%%LHPEOPLE%%', () => countries.map((c, i) => `<li><a href="${c.slug}.html">${portrait(c, 'lh-person', i > 2)}</a></li>`).join(''));
  body = body.replace('%%LHFLAGS%%', () => countries.map((c) => `<li><a href="${c.slug}.html"><span aria-hidden="true">${c.flag}</span> ${esc(c.code === 'GB' ? 'UK' : c.code === 'US' ? 'US' : c.code === 'AE' ? 'UAE' : c.name)}</a></li>`).join(''));
  body = body.replace('%%STAMPS%%', () => types.map((t, i) => stamp(t.art, esc(t.short), esc(t.stamp), t.slug + '.html', i % 2 ? 'r' : 'l')).join('\n        '));
  if (/%%|@@/.test(body)) throw new Error(file + ': an unknown %%placeholder%% is left');
  const pagePath = meta.path || '';
  const head = partial('head').replace(/%%TITLE%%/g, esc(meta.title)).replace(/%%DESC%%/g, esc(meta.description))
    .replace('%%PATH%%', pagePath).replace('%%JSONLD%%', jsonld)
    .replace('@@CSSHASH@@', cssHash).replace(/@@JSHASH@@/g, jsHash);
  let header = partial('header').replace('%%THEME%%', meta.theme);
  const navHref = pagePath || 'index.html';
  header = header.replace(new RegExp(`(<a href="${navHref.replace('.', '\\.')}")>`), '$1 aria-current="page">');
  const html = head + header + '\n' + body + '\n' + partial('footer');
  if (/%%|@@/.test(html)) throw new Error(file + ': a placeholder was not filled');
  return html;
}
// Business-type pages (Restaurant, Café, …) come from data/business-types.json + partials/biz.html.
const virtual = {};
const types = JSON.parse(read(path.join(src, 'data/business-types.json')));
for (const t of types) {
  for (const k of ['slug', 'name', 'short', 'art', 'stamp', 'theme', 'word', 'lead', 'tail', 'intro', 'points', 'plan']) if (!t[k]) throw new Error(`business type ${t.slug || '?'}: "${k}" is missing`);
  if (!/^[a-z-]+$/.test(t.slug)) throw new Error('bad slug ' + t.slug);
  const links = types.map((o) => `<li><a href="${o.slug}.html"${o.slug === t.slug ? ' aria-current="page"' : ''}>${esc(o.name)}</a></li>`).join('');
  const points = t.points.map(([h, p]) => `<li><h3>${esc(h)}</h3><p>${esc(p)}</p></li>`).join('');
  const body = partial('biz').replace('%%THEME%%', t.theme).replace('%%WORD%%', esc(t.word)).replace('%%LEAD%%', esc(t.lead))
    .replace('%%TAIL%%', esc(t.tail)).replace('%%INTRO%%', esc(t.intro)).replace('%%NAME%%', esc(t.name))
    .replace('%%NAMELOWER%%', esc(t.name.toLowerCase().replace(/^café$/, 'cafés').replace(/^restaurant$/, 'restaurants')))
    .replace('%%TYPELINKS%%', links).replace('%%POINTS%%', points).replace('%%PLAN%%', esc(t.plan));
  virtual[t.slug + '.html'] = `<!--\ntitle: KIRO for ${t.name.toLowerCase()}: billing, kitchen tickets and GST\ndescription: ${t.intro}\ntheme: ${t.theme}\npath: ${t.slug}.html\nart: ${t.art} | ${t.short} | ${t.stamp}\n-->\n` + body;
}

// Country pages (India, UAE, UK, US, Canada, Australia) come from data/countries.json + partials/country.html.
// Prices: owner decision 15 Dec 2026 ("Higher local price"). Settings match the app's COUNTRY table.
const countries = JSON.parse(read(path.join(src, 'data/countries.json')));
const portrait = (c, cls, lazy) => `<picture class="${cls}"><source srcset="assets/v3/people/${c.slug}.webp" type="image/webp"><img src="assets/v3/people/${c.slug}.jpg" width="560" height="630" alt="${esc(c.portraitAlt)}"${lazy ? ' loading="lazy"' : ''}></picture>`;
const TICK = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10.5l4 4 8-9"/></svg>';
function plansFor(c) {
  const li = (x) => `<li>${TICK}${esc(x)}</li>`;
  const plan = (cls, flag, name, who, price, extra, items, btn) =>
    `        <article class="plan${cls}">${flag}\n          <h3>${name}</h3>\n          <p class="plan-who">${who}</p>\n          <p class="plan-price">${esc(price)} <small>a year</small></p>${extra}\n          <ul>${items.map(li).join('')}</ul>\n          ${btn}\n        </article>`;
  return '      <div class="plans">\n' + [
    plan('', '', 'Basic', 'For one counter getting started', c.basic, '', ['Billing: ' + c.pay, 'Menu, tables and kitchen tickets', 'Printed and WhatsApp bills', '3 logins, 1 outlet'], '<a class="btn btn-line" href="contact.html#demo">Ask for Basic</a>'),
    plan(' plan-pro', '<span class="plan-flag">Most shops pick this</span>', 'Pro', 'For a busy restaurant with a team', c.pro, '', ['Everything in Basic', 'Stock, expenses and ' + c.credit.toLowerCase(), c.reports, 'Staff attendance and salaries', '8 logins, 1 outlet, priority support'], '<a class="btn btn-solid" href="contact.html#demo">Ask for Pro</a>'),
    plan('', '', 'Custom', 'For more than one outlet', c.custom, `\n          <p class="plan-extra">+ ${esc(c.outlet)} a year for each extra outlet</p>`, ['Everything in Pro', 'Branches and more logins', 'Help moving your old data', 'A support person for your team'], '<a class="btn btn-line" href="contact.html">Talk to us</a>'),
  ].join('\n') + '\n      </div>';
}
for (const c of countries) {
  for (const k of ['slug', 'code', 'flag', 'name', 'word', 'theme', 'money', 'tax', 'bill', 'lead', 'tail', 'intro', 'pay', 'credit', 'reports', 'basic', 'pro', 'custom', 'outlet', 'priceNote', 'priceIn', 'portraitAlt', 'apps', 'scan']) if (!c[k]) throw new Error(`country ${c.slug || '?'}: "${k}" is missing`);
  if (!/^[a-z-]+$/.test(c.slug)) throw new Error('bad slug ' + c.slug);
  const links = countries.map((o) => `<li><a href="${o.slug}.html"${o.slug === c.slug ? ' aria-current="page"' : ''}>${o.flag} ${esc(o.name)}</a></li>`).join('');
  const payNote = c.code === 'IN' ? '' : 'Paying from outside India? <a href="contact.html">Talk to us</a> and we will set up your yearly plan.';
  const body = partial('country').replaceAll('%%THEME%%', c.theme).replaceAll('%%WORD%%', esc(c.word)).replaceAll('%%FLAG%%', c.flag)
    .replaceAll('%%NAME%%', esc(c.name)).replace('%%LEAD%%', esc(c.lead)).replace('%%TAIL%%', esc(c.tail)).replace('%%INTRO%%', esc(c.intro))
    .replace('%%COUNTRYLINKS%%', links).replaceAll('%%MONEY%%', esc(c.money)).replace('%%TAX%%', esc(c.tax)).replace('%%BILL%%', esc(c.bill))
    .replace('%%PAY%%', esc(c.pay)).replace('%%APPS%%', esc(c.apps)).replace('%%SCAN%%', esc(c.scan)).replace('%%PRICEIN%%', esc(c.priceIn)).replace('%%PORTRAIT%%', portrait(c, 'page-portrait', false)).replace('%%PLANS%%', plansFor(c)).replace('%%PRICENOTE%%', esc(c.priceNote)).replace('%%PAYNOTE%%', payNote);
  virtual[c.slug + '.html'] = `<!--\ntitle: KIRO in ${c.name}: billing, ${c.tax.split(/[ ,:·]/)[0]} and prices in ${c.money}\ndescription: ${c.intro}\ntheme: ${c.theme}\npath: ${c.slug}.html\n-->\n` + body;
}
function countryCards() {
  return countries.map((c) => `        <li><a class="country country-${c.slug}" href="${c.slug}.html">
          ${portrait(c, 'country-pic', true).replace(/alt="[^"]*"/, 'alt=""')}
          <span class="country-flag" aria-hidden="true">${c.flag}</span>
          <h3 class="country-name">${esc(c.name)}</h3>
          <dl class="country-facts"><div><dt>Money</dt><dd>${esc(c.money)}</dd></div><div><dt>Tax</dt><dd>${esc(c.tax)}</dd></div><div><dt>Basic</dt><dd>${esc(c.basic)} a year</dd></div></dl>
          <span class="country-go">See ${c.code === 'IN' ? 'plans' : 'prices'} for ${esc(c.name)}</span>
        </a></li>`).join('\n');
}
const pages = fs.readdirSync(path.join(src, 'pages')).filter((f) => f.endsWith('.html')).sort().concat(Object.keys(virtual).sort());
const built = Object.fromEntries(pages.map((f) => [f, buildPage(f)]));

// 4. Write or check
if (check) {
  const bad = [];
  if (read(path.join(out, 'kiro.css')) !== css) bad.push('assets/v3/kiro.css');
  if (!fs.existsSync(path.join(out, 'art.svg')) || read(path.join(out, 'art.svg')) !== art) bad.push('assets/v3/art.svg');
  for (const [f, html] of Object.entries(built)) if (!fs.existsSync(path.join(site, f)) || read(path.join(site, f)) !== html) bad.push(f);
  if (bad.length) { console.error('Out of date, run node tools/build-v3.mjs: ' + bad.join(', ')); process.exit(1); }
  console.log(`Website v3 build is up to date (${pages.length} pages).`);
} else {
  fs.writeFileSync(path.join(out, 'kiro.css'), css);
  fs.writeFileSync(path.join(out, 'art.svg'), art);
  for (const [f, html] of Object.entries(built)) fs.writeFileSync(path.join(site, f), html);
  console.log(`Built ${pages.length} pages, kiro.css ${(css.length / 1024).toFixed(1)} KB (v=${cssHash}), js v=${jsHash}`);
}
