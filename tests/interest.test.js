// Part of the automated test suite. Run all suites with:  npm test
// Interest rates: optional APY on asset accounts (shown on the line, monthly interest on Net Worth)
// and the APR on debts (prompted on the line, averaged on the Debts tab).
const BASE = process.env.BASE_URL || 'http://localhost:8765/';
const { chromium, devices } = require('playwright');
const OUT = require('path').join(__dirname, 'output');
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('  ✓', m); };

(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2 })).newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto(BASE); await p.waitForSelector('.hero');
  const line = (n) => p.textContent(`.item:has-text("${n}") .item-date`);

  // ---- savings APY
  await p.click('.item:has-text("Savings 1")');
  assert(await p.isVisible('#f-rate'), 'savings account has an interest rate field');
  await p.fill('#f-value', '12000'); await p.fill('#f-rate', 'lots'); await p.click('#item-form button[type=submit]');
  assert((await p.textContent('#f-err')).includes('Interest rate should be a percentage'), 'invalid rate rejected');
  await p.fill('#f-rate', '4.5%'); await p.click('#item-form button[type=submit]');
  assert((await line('Savings 1')).startsWith('4.5% APY · Updated'), 'rate shown on the line: ' + await line('Savings 1'));
  assert(!(await line('Checking')).includes('APY'), 'accounts without a rate show none');
  assert((await p.textContent('#nw-interest')).replace(/\s+/g, ' ').includes('Interest earned ≈ $45.00/mo') && (await p.textContent('#nw-interest')).includes('$540'), 'Net Worth shows interest earned per month and year: ' + (await p.textContent('#nw-interest')).replace(/\s+/g, ' '));
  await p.click('.item:has-text("Savings 2")'); await p.fill('#f-value', '6000'); await p.fill('#f-rate', '3'); await p.click('#item-form button[type=submit]');
  assert((await p.textContent('#nw-interest')).includes('$60.00'), 'interest adds up across accounts ($45 + $15)');
  await p.screenshot({ path: `${OUT}/i1-networth.png` });
  await p.click('#btn-hide');
  assert(!(await p.textContent('#nw-interest')).includes('$6'), 'eye button hides the interest amounts too');
  await p.click('#btn-hide');
  await p.click('.item:has-text("Savings 2")'); await p.fill('#f-rate', ''); await p.click('#item-form button[type=submit]');
  assert(!(await line('Savings 2')).includes('APY') && (await p.textContent('#nw-interest')).includes('$45.00'), 'clearing the rate removes it');
  await p.click('.item:has-text("Car 1")');
  assert(!(await p.$('#f-rate')), 'cars have no interest rate field');
  await p.keyboard.press('Escape');
  await p.reload(); await p.waitForSelector('.hero');
  assert((await line('Savings 1')).startsWith('4.5% APY'), 'rate kept after reopening');

  // ---- debts APR
  await p.click('.tab[data-tab=debts]');
  await p.fill('#debt-add [name=name]', 'Visa'); await p.fill('#debt-add [name=balance]', '2400'); await p.press('#debt-add [name=balance]', 'Enter');
  assert((await line('Visa')).includes('Add APR'), 'a debt without an APR asks for one');
  await p.click('.item:has-text("Visa")');
  assert((await p.textContent('label:has(#d-apr) span')).includes('Interest rate, APR'), 'debt panel labels the field "Interest rate, APR %"');
  await p.fill('#d-apr', '24'); await p.click('#debt-form button[type=submit]');
  assert((await line('Visa')).startsWith('24% APR') && !(await line('Visa')).includes('Add APR'), 'APR shown on the line');
  assert((await p.textContent('#view .hero')).replace(/\s+/g, ' ').includes('Interest ≈ $48.00/mo'), 'Debts tab shows the monthly interest cost');

  // ---- stored data is cleaned
  const n = await p.evaluate(() => normalizeState({ categories: [{ name: 'Cash', items: [{ name: 'A', value: 1, rate: '4.256' }, { name: 'B', value: 1, rate: 'x' }, { name: 'C', value: 1, rate: -150 }, { name: 'D', value: 1 }] }], debts: [{ name: 'V', balance: 1, apr: '' }] }));
  assert(n.categories[0].items.map((i) => i.rate).join() === '4.26,,100,' && n.debts[0].apr === null, 'rates cleaned: rounded, invalid → none, capped at 100');
  console.log(errs.length ? 'ERRORS: ' + errs.join('\n') : 'No console errors');
  assert(!errs.length, 'no console errors');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
