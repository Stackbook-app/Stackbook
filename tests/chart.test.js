// Part of the automated test suite. Run all suites with:  npm test
// BASE_URL (set by tests/run-all.js) is where the app is served; screenshots go to tests/output/.
const BASE = process.env.BASE_URL || 'http://localhost:8765/';
// Simulates weeks of real use with a controllable clock and inspects the recorded history + chart.
const { chromium, devices } = require('playwright');
const OUT = require('path').join(__dirname, 'output');
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('  ✓', m); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2 });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  const day = async (iso) => { await p.clock.setFixedTime(new Date(iso + 'T12:00:00')); await p.reload(); await p.waitForSelector('.hero'); };
  const set = async (n, v) => { await p.click(`.item:has-text("${n}")`); await p.fill('#f-value', v); await p.click('#item-form button[type=submit]'); };
  const hist = () => p.evaluate(() => state.history.map((h) => `${h.date}=${h.total}`).join(' '));
  await p.clock.install({ time: new Date('2026-11-01T12:00:00') });
  await p.goto(BASE); await p.waitForSelector('.hero');

  // Day 1: set up several values (only the end-of-day total should be kept)
  await set('Checking', '3000'); await set('Savings 1', '7000'); await set('Brokerage', '20000');
  assert(await hist() === '2026-11-01=30000', 'day 1: one point, final total of the day: ' + await hist());
  assert((await p.textContent('.hero')).includes('builds itself'), 'day 1: chart waits for a 2nd day');

  // Day 2: opened, nothing changed → no new point
  await day('2026-11-02');
  assert(await hist() === '2026-11-01=30000', 'opening without changes adds nothing');

  // Day 10: brokerage up; debt added same day
  await day('2026-11-10'); await set('Brokerage', '22500');
  await p.click('.tab[data-tab=debts]'); await p.fill('#debt-add [name=name]', 'Visa'); await p.fill('#debt-add [name=balance]', '1000'); await p.press('#debt-add [name=balance]', 'Enter');
  await p.click('.tab[data-tab=networth]');
  assert(await hist() === '2026-11-01=30000 2026-11-10=31500', 'day 10: assets AND debts captured: ' + await hist());

  // Day 25: paid down debt only
  await day('2026-11-25'); await p.click('.tab[data-tab=debts]'); await p.click('[data-action=edit-debt]'); await p.fill('#d-bal', '400'); await p.click('#debt-form button[type=submit]');
  await p.click('.tab[data-tab=networth]');
  assert((await hist()).endsWith('2026-11-25=32100'), 'paying down a debt raises net worth on the chart');

  // Bills/trades/goals don't touch net worth history
  await p.click('.tab[data-tab=trades]'); await p.fill('#qa-form [name=amount]', '500'); await p.press('#qa-form [name=amount]', 'Enter');
  await p.click('.tab[data-tab=networth]');
  assert(!(await hist()).includes('32600'), 'logging a trade does not change net worth (by design)');

  // Today = Dec 21: chart extends to today with the current total; ranges
  await day('2026-12-21');
  await p.click('[data-range="1M"]');
  const m1 = (await p.textContent('.hero-change')).replace(/\s+/g, ' ').trim();
  assert(m1.includes('$600.00 (1.9%)'), '1M (since Nov 21): +$600 from the Nov 25 debt payment: ' + m1);
  await p.click('[data-range="3M"]');
  const m3 = (await p.textContent('.hero-change')).replace(/\s+/g, ' ').trim();
  assert(m3.includes('$2,100.00 (7.0%)'), '3M: +$2,100 (7.0%) since Nov 1: ' + m3);
  const path = await p.getAttribute('.spark path:nth-of-type(2)', 'd');
  assert(path.split(/[ML]/).filter(Boolean).length === 4, 'chart has 4 points (3 snapshots + today): ' + path);
  await p.screenshot({ path: `${OUT}/70-chart.png`, clip: { x: 0, y: 50, width: 390, height: 300 } });
  console.log(errs.length ? 'ERRORS: ' + errs.join('\n') : 'No console errors');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
