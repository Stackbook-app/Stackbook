// Part of the automated test suite. Run all suites with:  npm test
// BASE_URL (set by tests/run-all.js) is where the app is served; screenshots go to tests/output/.
const BASE = process.env.BASE_URL || 'http://localhost:8765/';
// Tests restore points + encrypted cloud backup against an in-memory mock of the GitHub Gist API.
const { chromium, devices } = require('playwright');
const OUT = require('path').join(__dirname, 'output');
const APP_URL = BASE;
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('  ✓', m); };

// ---- mock GitHub ----
const GOOD = 'ghp_good', REVOKED = 'ghp_revoked';
const gists = new Map(); // id -> { files, history: [{version, committed_at, files}] }
let nextId = 1, calls = [], mockOffline = false;
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization,content-type,accept', 'Access-Control-Allow-Methods': 'GET,POST,PATCH,OPTIONS' };
async function handler(route) {
  const req = route.request();
  const u = new URL(req.url());
  const json = (status, body) => route.fulfill({ status, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (mockOffline) return route.abort('internetdisconnected');
  if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
  calls.push(`${req.method()} ${u.pathname}`);
  const auth = req.headers()['authorization'] || '';
  if (auth !== `Bearer ${GOOD}`) return json(401, { message: 'Bad credentials' });
  const p = u.pathname.split('/').filter(Boolean);
  const snap = (g) => ({ id: g.id, files: Object.fromEntries(Object.entries(g.files).map(([k, v]) => [k, { filename: k, content: v, truncated: false }])) });
  const commit = (g) => g.history.unshift({ version: 'v' + Math.random().toString(36).slice(2, 10), committed_at: new Date(Date.now() + g.history.length * 1000).toISOString(), files: { ...g.files } });
  if (p[0] === 'user') return json(200, { login: 'testuser' });
  if (p[0] === 'gists' && p.length === 1 && req.method() === 'GET') return json(200, [...gists.values()].map(snap));
  if (p[0] === 'gists' && p.length === 1 && req.method() === 'POST') {
    const b = req.postDataJSON(); const id = 'g' + nextId++;
    const g = { id, files: Object.fromEntries(Object.entries(b.files).map(([k, v]) => [k, v.content])), history: [], public: b.public };
    commit(g); gists.set(id, g); return json(201, snap(g));
  }
  const g = gists.get(p[1]);
  if (!g) return json(404, { message: 'Not Found' });
  if (p.length === 2 && req.method() === 'PATCH') {
    const b = req.postDataJSON(); for (const [k, v] of Object.entries(b.files)) g.files[k] = v.content; commit(g); return json(200, snap(g));
  }
  if (p.length === 2) return json(200, snap(g));
  if (p[2] === 'commits') return json(200, g.history.map(({ version, committed_at }) => ({ version, committed_at })));
  const h = g.history.find((x) => x.version === p[2]);
  return h ? json(200, snap({ id: g.id, files: h.files })) : json(404, {});
}

async function phone(browser, name) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 });
  await ctx.route('https://api.github.com/**', handler);
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(`[${name}] ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') page.errors.push(`[${name}] ${m.text()}`); });
  await page.goto(APP_URL); await page.waitForSelector('.hero');
  return { ctx, page };
}
const total = (page) => page.textContent('#nw-total').then((t) => t.trim());
async function setValue(page, item, v) { await page.click(`.item:has-text("${item}")`); await page.fill('#f-value', v); await page.click('#item-form button[type=submit]'); }
async function connect(page, token, pass) {
  await page.click('[data-action=settings]');
  if (!(await page.isVisible('#s-cloud'))) await page.click('details.advanced summary'); // GitHub backup lives under "Advanced"
  await page.click('#s-cloud');
  await page.fill('#g-token', token); await page.fill('#g-pass', pass); await page.fill('#g-pass2', pass);
  await page.click('#g-go');
}

(async () => {
  const browser = await chromium.launch();

  // ===== Phone A: first device
  const A = await phone(browser, 'A');
  await setValue(A.page, 'Checking', '5000');
  await setValue(A.page, 'Savings 1', '10000');
  assert((await A.page.textContent('.notice')).includes('backed up'), 'backup reminder shows when there is data and no backup');
  await A.page.screenshot({ path: `${OUT}/20-reminder.png` });
  // Settings: backup file is the main option; GitHub is tucked under Advanced
  await A.page.click('[data-action=settings]'); await A.page.waitForTimeout(300);
  assert(await A.page.isVisible('#s-export') && (await A.page.textContent('#s-export')).includes('Save a backup file'), 'Settings: "Save a backup file" is the main backup option');
  assert(!(await A.page.isVisible('#s-cloud')) && await A.page.isVisible('details.advanced summary'), 'GitHub backup is tucked under "Advanced"');
  await A.page.keyboard.press('Escape');
  // One tap from the reminder saves a backup file, and the reminder goes away
  const [dl] = await Promise.all([A.page.waitForEvent('download'), A.page.click('[data-action=backup-now]')]);
  assert(/^stackbook-backup-\d{4}-\d{2}-\d{2}\.json$/.test(dl.suggestedFilename()), 'reminder "Back up now" saves a backup file: ' + dl.suggestedFilename());
  const saved = JSON.parse(require('fs').readFileSync(await dl.path(), 'utf8'));
  assert(saved.categories && saved.categories[0].items.some((i) => i.value === 5000), 'backup file contains the data');
  assert(!(await A.page.textContent('#view')).includes("isn't backed up"), 'reminder disappears after backing up');

  // restore point exists after reload (daily)
  await A.page.reload(); await A.page.waitForTimeout(300);
  // wrong token
  await connect(A.page, REVOKED, 'correct horse');
  await A.page.waitForSelector('#g-err:not([hidden])');
  assert((await A.page.textContent('#g-err')).includes('rejected the token'), 'bad token shows a clear error');
  await A.page.screenshot({ path: `${OUT}/21-cloud-setup.png` });
  await A.page.fill('#g-token', GOOD); await A.page.click('#g-go');
  await A.page.waitForSelector('.toast:has-text("Cloud backup is on")');
  assert(gists.size === 1, 'secret gist created');
  const g = [...gists.values()][0];
  const content = Object.values(g.files)[0];
  assert(!content.includes('Checking') && !content.includes('5000') && content.includes('AES-GCM'), 'uploaded content is encrypted');
  assert(g.public === false, 'gist is secret (not public)');
  assert(!(await A.page.evaluate(() => localStorage.getItem('nwt.state.v1'))).includes('ghp_'), 'token not stored in app data / exports');

  // auto backup after a change
  await setValue(A.page, 'Checking', '6000');
  await A.page.waitForTimeout(5500);
  assert(g.history.length === 2, 'auto-backup after change (versions: ' + g.history.length + ')');
  await A.page.click('[data-action=settings]');
  assert((await A.page.textContent('#cloud-status')).includes('Backed up'), 'settings shows last backup');
  await A.page.screenshot({ path: `${OUT}/22-settings-cloud.png`, fullPage: true });
  await A.page.click('.sheet [data-close].icon-btn');

  // offline: change → pending, no scary error → back online → uploads
  await A.ctx.setOffline(true); mockOffline = true;
  await setValue(A.page, 'Savings 2', '777');
  await A.page.waitForTimeout(5000);
  assert(g.history.length === 2, 'offline: nothing uploaded');
  assert(!(await A.page.textContent('#view')).includes("isn't working"), 'offline does not show an error');
  await A.ctx.setOffline(false); mockOffline = false;
  await A.page.evaluate(() => window.dispatchEvent(new Event('online')));
  await A.page.waitForTimeout(1500);
  assert(g.history.length === 3, 'uploads when back online');

  // erase → paused, cloud copy untouched, restore point undoes it
  await A.page.click('[data-action=settings]'); await A.page.click('#s-erase'); await A.page.click('.dialog [data-r="1"]');
  await A.page.waitForTimeout(5500);
  assert(g.history.length === 3, 'erase does NOT overwrite cloud backup');
  assert(await total(A.page) === '$0.00', 'erased');
  await A.page.click('[data-action=settings]'); await A.page.click('#s-snaps');
  await A.page.waitForSelector('[data-snap]');
  await A.page.screenshot({ path: `${OUT}/23-restore-points.png` });
  await A.page.click('[data-snap] >> nth=0'); await A.page.click('.dialog [data-r="1"]');
  await A.page.waitForTimeout(300);
  assert(await total(A.page) === '$16,777.00', 'restore point brings data back: ' + await total(A.page));

  // restore an older cloud version
  await A.page.click('[data-action=settings]'); await A.page.click('#s-pull');
  await A.page.waitForSelector('[data-ver]');
  assert(await A.page.locator('[data-ver]').count() === 3, 'cloud keeps every version');
  await A.page.screenshot({ path: `${OUT}/24-cloud-versions.png` });
  await A.page.click('[data-ver] >> nth=2'); // oldest
  await A.page.click('.dialog [data-r="1"]');
  await A.page.waitForTimeout(400);
  assert(await total(A.page) === '$15,000.00', 'older cloud version restored: ' + await total(A.page));
  await A.page.waitForTimeout(5000);
  assert(g.history.length === 3, 'restoring does not immediately re-upload the same data');

  // ===== Phone B: new phone, same account
  const B = await phone(browser, 'B');
  await connect(B.page, GOOD, 'wrong passphrase');
  await B.page.waitForSelector('#g-err:not([hidden])');
  assert((await B.page.textContent('#g-err')).includes("doesn't open it"), 'wrong passphrase on new phone is rejected');
  await B.page.fill('#g-pass', 'correct horse'); await B.page.fill('#g-pass2', 'correct horse'); await B.page.click('#g-go');
  await B.page.waitForSelector('.dialog');
  await B.page.screenshot({ path: `${OUT}/25-new-phone.png` });
  await B.page.click('.dialog [data-i="0"]');
  await B.page.waitForTimeout(400);
  assert(await total(B.page) === '$16,777.00', 'new phone restores latest backup: ' + await total(B.page));
  assert(gists.size === 1, 'no duplicate gist created');

  // revoked token later → visible warning
  await A.page.evaluate(() => { const c = JSON.parse(localStorage.getItem('nwt.cloud.v1')); c.token = 'ghp_revoked'; localStorage.setItem('nwt.cloud.v1', JSON.stringify(c)); });
  await A.page.reload(); await A.page.waitForSelector('.hero');
  await setValue(A.page, 'Checking', '1');
  await A.page.waitForTimeout(5500);
  await A.page.click('.tab[data-tab=networth]');
  assert((await A.page.textContent('#view')).includes("Cloud backup isn't working"), 'revoked token shows a warning on the dashboard');
  await A.page.screenshot({ path: `${OUT}/26-cloud-error.png` });

  // forgot passphrase: turn off, reconnect with a new passphrase, replace backup
  await A.page.click('[data-action=settings]'); await A.page.click('#s-disconnect'); await A.page.click('.dialog [data-r="1"]');
  const before = g.history.length;
  await connect(A.page, GOOD, 'brand new passphrase');
  await A.page.waitForSelector('.dialog:has-text("Passphrase doesn")');
  await A.page.click('.dialog [data-i="0"]');
  await A.page.waitForSelector('.toast:has-text("New cloud backup started")');
  assert(g.history.length === before + 1 && gists.size === 1, 'forgot passphrase: replaces backup in the same gist');
  const ok = await A.page.evaluate(async (c) => { const r = await decryptBackup(c, 'brand new passphrase'); return r.state.categories.length > 0; }, Object.values(g.files)[0]);
  assert(ok, 'new backup opens with the new passphrase');

  // forgot PIN wipes cloud login + restore points
  await B.page.click('[data-action=settings]'); await B.page.click('#s-pin');
  await B.page.fill('#p1', '1234'); await B.page.fill('#p2', '1234'); await B.page.click('#pin-form button[type=submit]');
  await B.page.reload();
  await B.page.click('#keypad [data-key=forgot]'); await B.page.click('.dialog [data-r="1"]');
  await B.page.waitForTimeout(400);
  const wiped = await B.page.evaluate(async () => ({ cloud: localStorage.getItem('nwt.cloud.v1'), snaps: (await snapList()).length }));
  assert(wiped.cloud === null && wiped.snaps === 0, 'forgot-PIN reset removes cloud login and restore points');
  assert(gists.size === 1 && g.history.length >= 3, 'forgot-PIN reset leaves the cloud backup intact');

  // share button
  await B.page.evaluate(() => { navigator.share = undefined; navigator.clipboard.writeText = async (t) => { window.__copied = t; }; });
  await B.page.click('[data-action=settings]'); await B.page.click('#s-share');
  assert((await B.page.evaluate(() => window.__copied)) === APP_URL, 'share copies the app link');

  const errs = [...A.page.errors, ...B.page.errors];
  console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'No console errors');
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
