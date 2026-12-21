#!/usr/bin/env node
/* =============================================================================
   Runs every tests/*.test.js suite against a local copy of the app.

     npm test              run all suites
     npm test -- goals     run only suites whose file name contains "goals"

   It first builds the website exactly as it is deployed (scripts/build-site.js →
   _site/), then serves _site/ on a free local port WITH the headers from _headers
   (security policy, caching, no injected scripts), the way Cloudflare Pages does. So the tests check
   what users actually get. Each suite runs in a headless phone-sized browser
   (Playwright + Chromium), and the run fails if any check fails.
   Screenshots from the last run are written to tests/output/ (not committed).
   ========================================================================== */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn, execFileSync } = require('child_process');

const SITE = path.resolve(__dirname, '..', '_site');
const OUT = path.join(__dirname, 'output');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
};

/** Parse a Cloudflare Pages _headers file into [{ re, headers }] rules. */
function readHeaderRules() {
  const rules = [];
  let current = null;
  for (const line of fs.readFileSync(path.join(SITE, '_headers'), 'utf8').split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) { // a path pattern; "*" matches anything
      const re = new RegExp('^' + line.trim().split('*').map((x) => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$');
      current = { re, headers: {} }; rules.push(current);
    } else if (current) {
      const i = line.indexOf(':');
      current.headers[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
  }
  return rules;
}

/** Static server for _site/ that applies _headers like Cloudflare Pages. */
function serve() {
  const rules = readHeaderRules();
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let rel = urlPath.endsWith('/') ? urlPath + 'index.html' : urlPath;
    const file = path.normalize(path.join(SITE, rel));
    // no escaping the folder; _headers is configuration, never served
    if (!file.startsWith(SITE + path.sep) || path.basename(file) === '_headers') { res.writeHead(404); res.end('Not found'); return; }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); res.end('Not found'); return; }
      const headers = { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' };
      rules.filter((r) => r.re.test(urlPath)).forEach((r) => Object.assign(headers, r.headers));
      if (!headers['Cache-Control']) headers['Cache-Control'] = 'no-store';
      res.writeHead(200, headers);
      res.end(data);
    });
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

function runSuite(file, baseUrl) {
  return new Promise((resolve) => {
    const started = Date.now();
    const child = spawn(process.execPath, [file], { env: { ...process.env, BASE_URL: baseUrl }, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    // A suite that hangs is a failure, not a stuck pipeline
    const timer = setTimeout(() => { out += '\nTIMED OUT after 5 minutes'; child.kill('SIGKILL'); }, 5 * 60 * 1000);
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ file, code, out, passed: (out.match(/^\s+✓/gm) || []).length, secs: ((Date.now() - started) / 1000).toFixed(1) });
    });
  });
}

(async () => {
  const filter = process.argv[2] || '';
  const suites = fs.readdirSync(__dirname).filter((f) => f.endsWith('.test.js') && f.includes(filter)).sort();
  if (!suites.length) { console.error(`No test suites match "${filter}"`); process.exit(1); }
  fs.mkdirSync(OUT, { recursive: true });

  // Build the site exactly as deployed; a failed build fails the run.
  execFileSync(process.execPath, [path.resolve(__dirname, '..', 'scripts', 'build-site.js')], { stdio: ['ignore', 'ignore', 'inherit'] });

  const server = await serve();
  const baseUrl = `http://127.0.0.1:${server.address().port}/`;
  console.log(`Serving the app at ${baseUrl}\nRunning ${suites.length} suite(s)…\n`);

  const results = [];
  for (const s of suites) {
    const r = await runSuite(path.join(__dirname, s), baseUrl);
    results.push(r);
    const ok = r.code === 0;
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${s.padEnd(30)} ${String(r.passed).padStart(3)} checks  ${r.secs}s`);
    if (!ok) console.log(r.out.split('\n').map((l) => `      ${l}`).join('\n'));
  }
  server.close();

  const failed = results.filter((r) => r.code !== 0);
  const total = results.reduce((n, r) => n + r.passed, 0);
  console.log(`\n${total} checks passed in ${results.length - failed.length}/${results.length} suites.`);
  if (failed.length) { console.log(`FAILED: ${failed.map((r) => r.file.split(path.sep).pop()).join(', ')}`); process.exit(1); }
})();
