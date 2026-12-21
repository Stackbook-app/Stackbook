#!/usr/bin/env node
/* =============================================================================
   Runs every tests/*.test.js suite against a local copy of the app.

     npm test              run all suites
     npm test -- goals     run only suites whose file name contains "goals"

   It serves the repository folder on a free local port (no other tools needed),
   runs each suite one after another in a headless phone-sized browser
   (Playwright + Chromium), and exits with an error if any check fails.
   Screenshots from the last run are written to tests/output/ (not committed).
   ========================================================================== */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(__dirname, 'output');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
};

/** Minimal static file server for the app folder. */
function serve() {
  const server = http.createServer((req, res) => {
    let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.normalize(path.join(ROOT, rel));
    if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403); res.end(); return; } // no escaping the folder
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); res.end('Not found'); return; }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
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
