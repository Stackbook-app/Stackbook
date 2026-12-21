// Part of the automated test suite. Run all suites with:  npm test
// BASE_URL (set by tests/run-all.js) is where the app is served; screenshots go to tests/output/.
const BASE = process.env.BASE_URL || 'http://localhost:8765/';
const { chromium, devices } = require('playwright');
const OUT = require('path').join(__dirname, 'output');
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('  ✓', m); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2 });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto(BASE); await p.waitForSelector('.hero');
  const order = () => p.$$eval('.tabbar .tab', (e) => e.map((x) => x.dataset.tab).join(','));
  const geometry = () => p.evaluate(() => {
    const bar = document.querySelector('.tabbar').getBoundingClientRect();
    const tabs = [...document.querySelectorAll('.tabbar .tab')].map((t) => { const r = t.getBoundingClientRect(); const cs = getComputedStyle(t); return `${Math.round(r.width)}x${Math.round(r.height)}@${cs.fontSize}`; });
    return `bar ${Math.round(bar.top)}/${Math.round(bar.height)} | ${tabs.join(' ')}`;
  });
  assert(await order() === 'networth,strategy,trades,goals,bills,debts', 'default order unchanged');
  const geoBefore = await geometry();
  await p.screenshot({ path: `${OUT}/a0-bar-before.png`, clip: { x: 0, y: 600, width: 390, height: 64 } });

  await p.click('[data-action=settings]'); await p.click('#s-tabs');
  await p.screenshot({ path: `${OUT}/a1-tab-sheet.png` });
  // Move Debts to 2nd position, Goals to the far right
  for (let k = 0; k < 4; k++) await p.click('#tab-order button[data-k=debts][data-dir="-1"]');
  await p.click('#tab-order button[data-k=goals][data-dir="1"]');
  assert(await order() === 'networth,debts,strategy,trades,bills,goals', 'bar re-ordered live: ' + await order());
  assert(await p.isDisabled('#tab-order button[data-k=networth][data-dir="-1"]') && await p.isDisabled('#tab-order button[data-k=goals][data-dir="1"]'), 'end arrows disabled');
  await p.click('.sheet [data-close].icon-btn');
  assert(await geometry() === geoBefore, 'tab bar looks identical (same sizes/position/font): ' + geoBefore);
  await p.screenshot({ path: `${OUT}/a2-bar-after.png`, clip: { x: 0, y: 600, width: 390, height: 64 } });

  await p.reload(); await p.waitForSelector('.hero');
  assert(await order() === 'networth,debts,strategy,trades,bills,goals', 'order kept after reopening');
  await p.click('.tab[data-tab=debts]');
  assert((await p.textContent('#title')) === 'Debts' && (await p.getAttribute('.tab[data-tab=debts]', 'aria-selected')) === 'true', 'tabs still switch correctly');
  // Older saved data without tabOrder / with junk → safe default
  const fixed = await p.evaluate(() => [normalizeState({}).ui.tabOrder.join(), normalizeState({ ui: { tabOrder: ['debts', 'bogus', 'debts'] } }).ui.tabOrder.join()]);
  assert(fixed[0] === 'networth,strategy,trades,goals,bills,debts', 'older backups get the original order');
  assert(fixed[1] === 'debts,networth,strategy,trades,goals,bills', 'bad saved order is repaired, no tab lost');
  await p.click('[data-action=settings]'); await p.click('#s-tabs'); await p.click('#tab-reset');
  assert(await order() === 'networth,strategy,trades,goals,bills,debts', 'reset restores the original order');
  console.log(errs.length ? 'ERRORS: ' + errs.join('\n') : 'No console errors');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
