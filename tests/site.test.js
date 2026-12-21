// Part of the automated test suite. Run all suites with:  npm test
// Published site: only the app's own files are served, the security headers are present,
// and the app runs under its Content-Security-Policy without being blocked.
const BASE = process.env.BASE_URL || 'http://localhost:8765/';
const { chromium, devices } = require('playwright');
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('  ✓', m); };

(async () => {
  const get = async (rel) => { const r = await fetch(new URL(rel, BASE)); return { status: r.status, headers: r.headers }; };

  // ---- Only the app is published
  for (const rel of ['', 'index.html', 'manifest.webmanifest', 'sw.js', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png']) {
    assert((await get(rel)).status === 200, `published: /${rel}`);
  }
  for (const rel of ['README.md', 'UPKEEP.md', 'docs/screenshot.png', 'GUIDE.txt', 'LICENSE', 'SECURITY.md', 'package.json', 'package-lock.json', 'tests/run-all.js', 'scripts/build-site.js', '_headers', '.github/workflows/tests.yml']) {
    assert((await get(rel)).status === 404, `not published: /${rel}`);
  }

  // ---- Security and caching headers
  const h = (await get('')).headers;
  const csp = h.get('content-security-policy') || '';
  assert(csp.includes("frame-ancestors 'none'") && csp.includes("object-src 'none'") && csp.includes('connect-src'), 'Content-Security-Policy set (no framing, no plugins, limited connections)');
  assert(h.get('x-content-type-options') === 'nosniff' && h.get('x-frame-options') === 'DENY' && h.get('referrer-policy') === 'no-referrer', 'nosniff, no framing, no referrer');
  assert((h.get('permissions-policy') || '').includes('camera=()'), 'camera, microphone and location turned off');
  assert((await get('sw.js')).headers.get('cache-control') === 'no-cache' && h.get('cache-control').split(/,\s*/).includes('no-cache'), 'page and service worker always checked for updates');
  assert(h.get('cache-control').split(/,\s*/).includes('no-transform'), 'page marked no-transform (Cloudflare adds no analytics or other scripts)');

  // ---- The app works under the policy (no blocked scripts, styles or connections)
  const b = await chromium.launch();
  const p = await (await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 })).newPage();
  const violations = [];
  p.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) violations.push(m.text()); });
  await p.goto(BASE); await p.waitForSelector('.hero');
  await p.click('.item:has-text("Checking")'); await p.fill('#f-value', '1234'); await p.click('#item-form button[type=submit]');
  assert((await p.textContent('#nw-total')).trim() === '$1,234.00', 'app runs under the security policy');
  for (const t of ['strategy', 'trades', 'goals', 'bills', 'debts', 'workout', 'calendar']) await p.click(`.tab[data-tab=${t}]`);
  await p.click('[data-action=settings]'); await p.waitForTimeout(300);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#s-export')]);
  assert(/stackbook-backup/.test(dl.suggestedFilename()), 'backup file download still works under the policy');
  const sw = await p.evaluate(async () => !!(await navigator.serviceWorker.ready).active);
  assert(sw, 'service worker (offline mode) allowed');
  const ghAllowed = await p.evaluate(async () => { try { await fetch('https://api.github.com/zen', { mode: 'no-cors' }); return 'allowed'; } catch (e) { return String(e); } });
  const elsewhere = await p.evaluate(async () => { try { await fetch('https://example.com/', { mode: 'no-cors' }); return 'allowed'; } catch (e) { return 'blocked'; } });
  assert(elsewhere === 'blocked', 'connections to other sites are blocked by the policy');
  assert(violations.filter((v) => !v.includes('example.com')).length === 0, `no policy violations during normal use${violations.length ? ': ' + violations.join(' | ') : ''}`);
  console.log(`    (GitHub API from the page: ${ghAllowed === 'allowed' ? 'allowed by policy' : 'network unavailable here, policy allows it'})`);
  assert(new URL(p.url()).host === new URL(BASE).host, 'a local copy is not forwarded to the official address');

  // ---- One official address: other addresses serving the app forward to https://stackbook.us.com
  // (each address keeps separate data). The hosts are simulated, so this needs no network.
  const html = require('fs').readFileSync(require('path').join(__dirname, '..', '_site', 'index.html'), 'utf8');
  const fwd = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1, serviceWorkers: 'block' });
  await fwd.route(/^https:\/\/([a-z0-9-]+\.)*(pages\.dev|stackbook\.us\.com)\//, (r) => {
    const u = new URL(r.request().url());
    if (u.hostname === 'stackbook.us.com') return r.fulfill({ contentType: 'text/html', body: '<title>official</title>' });
    if (u.pathname === '/') return r.fulfill({ contentType: 'text/html', body: html });
    return r.fulfill({ status: 404, body: '' });
  });
  const fp = await fwd.newPage();
  for (const from of ['stackbook-21q.pages.dev', 'www.stackbook.us.com']) {
    await fp.goto(`https://${from}/?ref=x#trades`); await fp.waitForURL(/^https:\/\/stackbook\.us\.com\//);
    assert(fp.url() === 'https://stackbook.us.com/?ref=x#trades', `${from} forwards to https://stackbook.us.com`);
  }
  await fp.goto('https://abc123.stackbook-21q.pages.dev/'); await fp.waitForSelector('.hero');
  assert(new URL(fp.url()).hostname === 'abc123.stackbook-21q.pages.dev', 'Cloudflare preview builds are not forwarded');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
