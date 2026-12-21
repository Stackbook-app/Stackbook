#!/usr/bin/env node
/* =============================================================================
   Builds the deployable website into _site/ (not committed).

     npm run build        (Cloudflare Pages runs this too)

   Only the files the app needs are published. Everything else in the repository
   (README, checklists, tests, license, package files) stays private, even though
   the website itself is public.

   The build fails if a file the service worker caches for offline use is missing,
   so a broken offline app can never be deployed.
   ========================================================================== */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, '_site');

// The complete list of what gets published. Add new app files here.
const PUBLISH = [
  'index.html',
  'manifest.webmanifest',
  'sw.js',
  '_headers', // security + caching headers (read by Cloudflare Pages, not served)
  'icons',
];

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT);
for (const item of PUBLISH) {
  const from = path.join(ROOT, item);
  if (!fs.existsSync(from)) throw new Error(`build-site: missing ${item}`);
  fs.cpSync(from, path.join(OUT, item), { recursive: true });
}

// Every path in sw.js ASSETS must exist in the published site.
const sw = fs.readFileSync(path.join(OUT, 'sw.js'), 'utf8');
const assets = (sw.match(/const ASSETS = \[([\s\S]*?)\];/) || [])[1];
if (!assets) throw new Error('build-site: could not read ASSETS from sw.js');
const missing = [...assets.matchAll(/'\.\/([^']*)'/g)]
  .map((m) => m[1])
  .filter((rel) => rel && !fs.existsSync(path.join(OUT, rel)));
if (missing.length) throw new Error(`build-site: sw.js caches files that are not published: ${missing.join(', ')}`);

const list = (dir, base = '') => fs.readdirSync(dir, { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? list(path.join(dir, e.name), `${base}${e.name}/`) : [`${base}${e.name}`]));
console.log(`Built _site/ with ${list(OUT).length} files:\n  ${list(OUT).join('\n  ')}`);
