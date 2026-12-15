// Builds website v3 from web/src/v3 into web/site/assets/v3 and stamps file versions into index.html.
//   node tools/build-v3.mjs          build (needs TypeScript: npx tsc or /opt/node-tools)
//   node tools/build-v3.mjs --check  fail if the committed files are not what the sources produce (CI)
// No outside packages are loaded by the website itself; TypeScript is only used here, at build time.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'web/src/v3');
const out = path.join(root, 'web/site/assets/v3');
const page = path.join(root, 'web/site/index.html');
const check = process.argv.includes('--check');

function tscBin() {
  for (const c of [process.env.TSC, path.join(root, 'node_modules/.bin/tsc'), '/opt/node-tools/node_modules/.bin/tsc']) if (c && fs.existsSync(c)) return c;
  return null;
}
const hash = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 10);

// 1. CSS: the numbered files, in order, joined into one file (one request for the whole design system).
const cssFiles = fs.readdirSync(path.join(src, 'css')).filter((f) => f.endsWith('.css')).sort();
const css = '/* KIRO website v3. Built from web/src/v3/css by tools/build-v3.mjs. Do not edit here. */\n' +
  cssFiles.map((f) => `/* ---- ${f} ---- */\n` + fs.readFileSync(path.join(src, 'css', f), 'utf8').trim() + '\n').join('\n');

// 2. JS: TypeScript compiled to plain ES modules (when the compiler is here); otherwise use the committed output.
const jsDir = path.join(out, 'js');
if (!check) {
  const tsc = tscBin();
  if (tsc) execFileSync(tsc, ['-p', path.join(src, 'tsconfig.json')], { stdio: 'inherit' });
  else console.log('TypeScript not found: keeping the committed JavaScript.');
}
const jsAll = fs.readdirSync(jsDir).filter((f) => f.endsWith('.js')).sort().map((f) => fs.readFileSync(path.join(jsDir, f), 'utf8')).join('\n');

// 3. Version stamps, so browsers and Netlify's cache fetch new files after every change.
const cssHash = hash(css), jsHash = hash(jsAll);
const html = fs.readFileSync(page, 'utf8')
  .replace(/kiro\.css\?v=[^"]+"/, `kiro.css?v=${cssHash}"`)
  .replace(/(js\/[a-z]+\.js)\?v=[^"]+"/g, `$1?v=${jsHash}"`);

if (check) {
  const bad = [];
  if (fs.readFileSync(path.join(out, 'kiro.css'), 'utf8') !== css) bad.push('assets/v3/kiro.css');
  if (fs.readFileSync(page, 'utf8') !== html) bad.push('index.html version stamps');
  if (bad.length) { console.error('Out of date, run node tools/build-v3.mjs: ' + bad.join(', ')); process.exit(1); }
  console.log('Website v3 build is up to date.');
} else {
  fs.writeFileSync(path.join(out, 'kiro.css'), css);
  fs.writeFileSync(page, html);
  console.log(`Built: kiro.css (${(css.length / 1024).toFixed(1)} KB, v=${cssHash}), js v=${jsHash}`);
}
