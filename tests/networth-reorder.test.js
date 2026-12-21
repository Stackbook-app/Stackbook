// Part of the automated test suite. Run all suites with:  npm test
// BASE_URL (set by tests/run-all.js) is where the app is served; screenshots go to tests/output/.
const BASE = process.env.BASE_URL || 'http://localhost:8765/';
const { chromium, devices } = require('playwright');
const OUT = require('path').join(__dirname, 'output');
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('  ✓', m); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto(BASE); await p.waitForSelector('.hero');
  // rename "Cash" section to "Money" and add a "Cash" item at the bottom
  await p.click('.cat:has-text("Checking") [data-action=cat-menu]'); await p.fill('#c-name', 'Money'); await p.click('#cat-form button[type=submit]');
  await p.click('.cat:has-text("Money") [data-action=add-item]'); await p.fill('#f-name', 'Cash'); await p.fill('#f-value', '300'); await p.click('#item-form button[type=submit]');
  await p.click('.item:has-text("Checking")'); await p.fill('#f-value', '2500'); await p.click('#item-form button[type=submit]');
  const names = () => p.$$eval('.cat:has-text("Money") .item-name', (e) => e.map((x) => x.textContent).join(','));
  const sections = () => p.$$eval('.cat .cat-name', (e) => e.map((x) => x.textContent).join(','));
  const secBefore = await sections(); const totalBefore = await p.textContent('#nw-total');
  assert(await names() === 'Checking,Savings 1,Savings 2,Cash', 'starts: ' + await names());
  await p.click('.cat:has-text("Money") [data-action=reorder-cat]');
  await p.screenshot({ path: `${OUT}/60-reorder.png` });
  assert(await p.isDisabled('.reorder-row:has-text("Checking") [data-dir="-1"]') && await p.isDisabled('.reorder-row:has-text("Cash") [data-dir="1"]'), 'top/bottom arrows disabled at the ends');
  for (let k = 0; k < 3; k++) await p.click('.reorder-row:has-text("Cash") [data-dir="-1"]');
  assert(await names() === 'Cash,Checking,Savings 1,Savings 2', 'Cash moved to top: ' + await names());
  await p.click('[data-action=reorder-done]');
  assert(await sections() === secBefore, 'section order unchanged: ' + secBefore);
  assert(await p.textContent('#nw-total') === totalBefore, 'total unchanged');
  assert(await p.locator('.reorder-row').count() === 0, 'Done leaves reorder mode');
  await p.reload(); await p.waitForSelector('.hero');
  assert(await names() === 'Cash,Checking,Savings 1,Savings 2', 'order saved after reopening');
  await p.click('.item:has-text("Cash")');
  assert(await p.inputValue('#f-value') === '300', 'items still tap to edit');
  await p.click('.sheet [data-close].icon-btn');
  // reorder works with amounts hidden; leaving tab exits reorder mode
  await p.click('#btn-hide'); await p.click('.cat:has-text("Retirement") [data-action=reorder-cat]');
  assert(!(await p.textContent('.cat:has-text("Retirement")')).includes('$0'), 'reorder mode respects hidden amounts');
  await p.click('.reorder-row:has-text("IRA") [data-dir="-1"]');
  assert((await p.$$eval('.cat:has-text("Retirement") .item-name', (e) => e.map((x) => x.textContent).join(','))) === 'IRA,401(k)', 'reorder in another section');
  await p.click('.tab[data-tab=goals]'); await p.click('.tab[data-tab=networth]');
  assert(await p.locator('.reorder-row').count() === 0, 'switching tabs exits reorder mode');
  await p.click('#btn-hide');
  await p.screenshot({ path: `${OUT}/61-reordered.png` });
  console.log(errs.length ? 'ERRORS: ' + errs.join('\n') : 'No console errors');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
