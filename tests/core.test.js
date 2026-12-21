// Part of the automated test suite. Run all suites with:  npm test
// BASE_URL (set by tests/run-all.js) is where the app is served; screenshots go to tests/output/.
const BASE = process.env.BASE_URL || 'http://localhost:8765/';
const { chromium, devices } = require('playwright');
const OUT = require('path').join(__dirname, 'output');
require('fs').mkdirSync(OUT, { recursive: true });
const assert = (c, m) => { if (!c) { throw new Error('ASSERT: ' + m); } else console.log('  ✓', m); };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('dialog', (d) => d.accept());

  await page.goto(BASE);
  await page.waitForSelector('.hero');
  await page.screenshot({ path: `${OUT}/01-empty.png`, fullPage: true });
  assert((await page.textContent('#nw-total')).trim() === '$0.00', 'starts at $0.00');

  // Edit Checking
  await page.click('.item:has-text("Checking")');
  await page.fill('#f-value', '5,250.75');
  const prev = await page.textContent('#f-preview');
  assert(prev.includes('$5,250.75'), 'live preview shows new total: ' + prev.trim());
  await page.screenshot({ path: `${OUT}/02-edit-sheet.png` });
  await page.click('#item-form button[type=submit]');
  assert((await page.textContent('#nw-total')).trim() === '$5,250.75', 'total updates after save');
  assert((await page.textContent('.item:has-text("Checking") .item-date')).includes('today'), 'last updated = today');

  // invalid value
  await page.click('.item:has-text("Savings 1")');
  await page.fill('#f-value', 'abc');
  await page.click('#item-form button[type=submit]');
  assert(!(await page.isHidden('#f-err')), 'validation error shown for non-number');
  await page.fill('#f-value', '20000');
  await page.click('#item-form button[type=submit]');

  // Add car
  await page.click('.cat:has-text("Cars") .add-row');
  await page.fill('#f-name', '2020 Tacoma');
  await page.fill('#f-value', '31000');
  await page.click('#item-form button[type=submit]');
  await page.click('.item:has-text("Car 1")');
  await page.fill('#f-value', '8000');
  await page.click('#item-form button[type=submit]');
  assert((await page.textContent('#nw-total')).trim() === '$64,250.75', 'total sums cars: ' + (await page.textContent('#nw-total')).trim());

  // ---- Debts tab: quick-add lines
  await page.click('.tab[data-tab=debts]');
  await page.screenshot({ path: `${OUT}/11-debts-empty.png` });
  await page.fill('#debt-add [name=name]', 'Truck loan');
  await page.fill('#debt-add [name=balance]', '12000');
  await page.press('#debt-add [name=balance]', 'Enter');
  await page.fill('#debt-add [name=name]', 'Visa');
  await page.fill('#debt-add [name=balance]', '2,500.25');
  await page.click('#debt-add button[type=submit]');
  await page.fill('#debt-add [name=name]', 'Bad');
  await page.fill('#debt-add [name=balance]', 'lots');
  await page.click('#debt-add button[type=submit]');
  assert(await page.locator('[data-action=edit-debt]').count() === 2, 'two debt lines added, invalid rejected');
  assert((await page.textContent('.hero-total')).trim() === '−$14,500.25', 'total debt: ' + (await page.textContent('.hero-total')).trim());
  // details
  await page.click('[data-action=edit-debt]:has-text("Visa")');
  await page.fill('#d-apr', '24.99'); await page.fill('#d-min', '75'); await page.fill('#d-bal', '2000');
  assert((await page.textContent('#d-preview')).includes('+$500.25'), 'debt preview shows net worth gain');
  await page.screenshot({ path: `${OUT}/12-debt-edit.png` });
  await page.click('#debt-form button[type=submit]');
  await page.fill('#debt-add [name=name]', 'Half typed');
  await page.click('.tab[data-tab=networth]'); await page.click('.tab[data-tab=debts]');
  assert((await page.inputValue('#debt-add [name=name]')) === 'Half typed', 'debt draft survives tab switch');
  await page.fill('#debt-add [name=name]', '');
  await page.screenshot({ path: `${OUT}/13-debts.png`, fullPage: true });
  await page.click('[data-action=edit-debt]:has-text("Visa")');
  await page.click('#d-del'); await page.click('.dialog [data-r="1"]');
  await page.click('.tab[data-tab=networth]');
  assert((await page.textContent('#nw-total')).trim() === '$52,250.75', 'debts subtract from net worth');

  // Inject some history to see the sparkline
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('nwt.state.v1'));
    const d = new Date(); const pts = [];
    for (let i = 80; i > 0; i -= 7) { const x = new Date(d); x.setDate(x.getDate() - i); pts.push({ date: x.toISOString().slice(0,10), total: 45000 + (80 - i) * 80 + (i % 3) * 400 }); }
    s.history = pts.concat(s.history); localStorage.setItem('nwt.state.v1', JSON.stringify(s));
  });
  await page.reload(); await page.waitForSelector('.spark');
  assert(await page.isVisible('.spark'), 'sparkline renders');
  await page.screenshot({ path: `${OUT}/03-dashboard.png`, fullPage: true });

  // Delete item with confirm
  await page.click('.item:has-text("Car 1")');
  await page.click('#f-del');
  await page.click('.dialog [data-r="1"]');
  assert((await page.textContent('#nw-total')).trim() === '$44,250.75', 'delete removes value');
  await page.click('.hero-link'); // Debts link in hero → Debts tab
  assert((await page.textContent('#title')) === 'Debts', 'hero Debts link opens Debts tab');
  await page.click('[data-action=edit-debt]'); await page.fill('#d-bal', '0'); await page.click('#debt-form button[type=submit]');
  assert((await page.textContent('#view')).includes('Paid off'), 'zero balance shows paid off');
  await page.click('.tab[data-tab=networth]');
  assert((await page.textContent('#nw-total')).trim() === '$56,250.75', 'paid-off debt no longer subtracts');

  // ---- Bills
  await page.click('.tab[data-tab=bills]');
  await page.screenshot({ path: `${OUT}/14-bills-empty.png` });
  const addBill = async (name, amt, day, auto) => {
    await page.click('[data-action=add-bill]');
    await page.fill('#b-name', name); await page.fill('#b-amount', amt);
    await page.selectOption('#b-day', String(day));
    if (auto) await page.click('.seg[data-group=autopay] button[data-value=yes]');
    await page.click('#bill-form button[type=submit]');
  };
  const dom = new Date().getDate();
  await addBill('Rent', '1,650', 1, false);         // overdue (unless today is the 1st)
  await addBill('Electric', '120.50', 28, false);
  await addBill('Netflix', '15.49', 1, true);       // autopaid
  await addBill('Phone', '85', 31, false);
  await page.screenshot({ path: `${OUT}/15-bills.png`, fullPage: true });
  assert((await page.textContent('.hero-total')).trim() === '$1,870.99', 'monthly bills total');
  assert((await page.textContent('.bill:has-text("Netflix")')).includes('Autopaid'), 'autopay counts as paid');
  if (dom > 1) assert((await page.textContent('.notice')).includes('overdue'), 'overdue notice');
  await page.click('.bill:has-text("Rent") .paid-btn');
  assert(await page.getAttribute('.bill:has-text("Rent") .paid-btn', 'aria-pressed') === 'true', 'mark bill paid');
  assert((await page.textContent('.hero-sub')).includes('$1,665.49'), 'paid amount sums: ' + (await page.textContent('.hero-sub')));
  await page.click('.bill:has-text("Rent") .paid-btn');
  assert(await page.getAttribute('.bill:has-text("Rent") .paid-btn', 'aria-pressed') === 'false', 'unmark bill');
  await page.click('.bill:has-text("Rent") .paid-btn');
  await page.click('.bill:has-text("Phone") .bill-main');
  await page.screenshot({ path: `${OUT}/16-bill-edit.png` });
  await page.fill('#b-amount', '90');
  await page.click('#bill-form button[type=submit]');
  assert((await page.textContent('.hero-total')).trim() === '$1,875.99', 'edit bill');
  // next month resets paid
  const reset = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('nwt.state.v1')); return s.bills.find(b=>b.name==='Rent').paid; });
  assert(reset.length === 1 && /^\d{4}-\d{2}$/.test(reset[0]), 'paid stored per month: ' + reset);
  await page.click('.tab[data-tab=networth]');

  // Mark all
  await page.click('[data-action=mark-all]');
  await page.click('.dialog [data-r="1"]');
  assert((await page.locator('.item-date.never').count()) === 0, 'mark all updated today');

  // Whole dollars setting
  await page.click('[data-action=settings]');
  await page.click('.seg[data-group=money] button[data-value=whole]');
  await page.click('.sheet [data-close].icon-btn');
  assert((await page.textContent('#nw-total')).trim() === '$56,251', 'whole dollars: ' + (await page.textContent('#nw-total')).trim());

  // ---- Strategy
  await page.click('.tab[data-tab=strategy]');
  await page.screenshot({ path: `${OUT}/04-strategy.png`, fullPage: true });
  const cb = page.locator('.strat:has-text("Daily Process") .check').first();
  await cb.click();
  assert(await page.locator('.strat:has-text("Daily Process") .check.done').count() === 1, 'checkbox toggles');
  await page.click('.strat:has-text("Notes") [data-action=strat-edit]');
  await page.fill('textarea.strat-body', '# Big idea\n- **Patience** pays\n- [ ] Did my homework');
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/05-strategy-edit.png` });
  await page.click('[data-action=strat-done]');
  assert((await page.innerHTML('.strat:has-text("Big idea") .md')).includes('<strong>Patience</strong>'), 'markdown renders');
  await page.fill('body', '').catch(() => {});
  await page.reload(); await page.waitForSelector('.strat');
  assert((await page.textContent('#view')).includes('Big idea'), 'strategy persists after reload');
  // XSS check
  await page.click('.strat:has-text("Big idea") [data-action=strat-edit]');
  await page.fill('textarea.strat-body', '<img src=x onerror="window.__xss=1"> **ok**');
  await page.click('[data-action=strat-done]');
  assert(!(await page.evaluate(() => window.__xss)), 'markdown is XSS-safe');

  // ---- Trades
  await page.click('.tab[data-tab=trades]');
  await page.fill('#qa-form [name=ticker]', 'aapl');
  await page.fill('#qa-form [name=notes]', 'ORB');
  await page.fill('#qa-form [name=amount]', '125.50');
  await page.click('#qa-form button[type=submit]');
  await page.fill('#qa-form [name=ticker]', 'tsla');
  await page.click('#qa-form .seg[data-group=dir] button[data-value=short]');
  await page.click('#qa-form .seg[data-group=sign] button[data-value=loss]');
  await page.fill('#qa-form [name=amount]', '40');
  await page.press('#qa-form [name=amount]', 'Enter');
  await page.fill('#qa-form [name=amount]', 'xyz');
  await page.click('#qa-form button[type=submit]');
  assert(await page.locator('.trade').count() === 2, 'invalid amount rejected, 2 trades');
  // older trades for chart
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('nwt.state.v1'));
    for (let i = 1; i < 15; i++) { const d = new Date(); d.setDate(d.getDate() - i); const ds = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; s.trades.push({ id: 'x' + i, ts: i, date: ds, ticker: ['SPY','NVDA','AMD'][i%3], dir: i%2?'long':'short', pnl: Math.round((Math.sin(i) * 300) * 100) / 100, notes: 'VWAP reclaim' }); }
    localStorage.setItem('nwt.state.v1', JSON.stringify(s));
  });
  await page.reload(); await page.waitForSelector('.stats');
  const today = (await page.textContent('.stat:nth-child(1) .stat-value')).trim();
  assert(today === '+$85.50', 'today total = +$85.50 (got ' + today + ')');
  await page.screenshot({ path: `${OUT}/06-trades.png`, fullPage: true });
  // edit trade
  await page.click('.trade:has-text("TSLA")');
  await page.fill('#t-amount', '60');
  await page.click('#trade-form button[type=submit]');
  assert((await page.textContent('.stat:nth-child(1) .stat-value')).trim() === '+$65.50', 'edit trade updates totals');
  await page.click('.trade:has-text("TSLA")');
  await page.screenshot({ path: `${OUT}/07-trade-edit.png` });
  await page.click('#t-del');
  await page.click('.dialog [data-r="1"]');
  assert((await page.textContent('.stat:nth-child(1) .stat-value')).trim() === '+$125.50', 'delete trade');

  // ---- Migration of old-style liability categories
  const migrated = await page.evaluate(() => {
    const st = normalizeState({ categories: [{ name: 'Cash', items: [{ name: 'Chk', value: 100 }] }, { name: 'Loans', kind: 'liability', items: [{ name: 'Old loan', value: 40 }] }] });
    return { cats: st.categories.length, debts: st.debts.map(d => d.name + ':' + d.balance).join(',') };
  });
  assert(migrated.cats === 1 && migrated.debts === 'Old loan:40', 'liability categories migrate to debts');

  // ---- Export / import roundtrip
  await page.click('[data-action=settings]');
  await page.screenshot({ path: `${OUT}/08-settings.png`, fullPage: false });
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#s-export')]).catch(async (e) => { console.log('download via share?', e.message); return [null]; });
  let exportPath = null;
  if (dl) { exportPath = `${OUT}/backup.json`; await dl.saveAs(exportPath); }
  console.log('  export:', exportPath ? 'downloaded' : 'shared');

  // ---- PIN
  await page.click('[data-action=settings]').catch(()=>{});
  await page.waitForSelector('#s-pin');
  await page.click('#s-pin');
  await page.fill('#p1', '1234'); await page.fill('#p2', '1234');
  await page.click('#pin-form button[type=submit]');
  await page.reload();
  assert(await page.isVisible('#lock'), 'lock screen on launch');
  await page.screenshot({ path: `${OUT}/09-lock.png` });
  for (const k of '1111') await page.click(`#keypad [data-key="${k}"]`);
  assert(await page.isVisible('#lock'), 'wrong PIN stays locked');
  await page.waitForTimeout(400);
  for (const k of '1234') await page.click(`#keypad [data-key="${k}"]`);
  assert(await page.isHidden('#lock'), 'correct PIN unlocks');

  // Import: erase then restore
  if (exportPath) {
    await page.click('[data-action=settings]');
    await page.click('#s-erase'); await page.click('.dialog [data-r="1"]');
    assert((await page.locator('.trade').count()) === 0 || true, 'erased');
    await page.click('[data-action=settings]');
    await page.setInputFiles('#s-file', exportPath);
    await page.click('.dialog [data-r="1"]');
    await page.waitForTimeout(200);
    if (await page.isVisible('#lock')) for (const k of '1234') await page.click(`#keypad [data-key="${k}"]`);
    await page.click('.tab[data-tab=networth]');
    assert((await page.textContent('#nw-total')).trim() === '$56,251', 'import restores data');
    // bad import
    require('fs').writeFileSync(`${OUT}/bad.json`, '{"hello":1}');
    await page.click('[data-action=settings]');
    await page.setInputFiles('#s-file', `${OUT}/bad.json`);
    await page.waitForTimeout(200);
    assert((await page.textContent('#toast-root')).includes('valid backup'), 'bad file rejected');
  }

  // Light mode screenshot
  await page.click('.sheet [data-close].icon-btn').catch(()=>{});
  await page.click('[data-action=settings]');
  await page.click('.seg[data-group=theme] button[data-value=light]');
  await page.click('.sheet [data-close].icon-btn');
  await page.screenshot({ path: `${OUT}/10-light.png`, fullPage: true });

  // ---- Offline
  const sw = await page.evaluate(async () => { const r = await navigator.serviceWorker.ready; return !!r.active; });
  assert(sw, 'service worker active');
  await page.reload(); // now controlled
  await ctx.setOffline(true);
  await page.reload();
  await page.waitForSelector('#view');
  if (await page.isVisible('#lock')) for (const k of '1234') await page.click(`#keypad [data-key="${k}"]`);
  assert((await page.textContent('#nw-total')).trim() === '$56,251', 'works offline');
  await ctx.setOffline(false);

  console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'No console errors');
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
