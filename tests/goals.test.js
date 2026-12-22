// Part of the automated test suite. Run all suites with:  npm test
// BASE_URL (set by tests/run-all.js) is where the app is served; screenshots go to tests/output/.
const BASE = process.env.BASE_URL || 'http://localhost:8765/';
const { chromium, devices } = require('playwright');
const OUT = require('path').join(__dirname, 'output');
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('  ✓', m); };
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 });
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  // --- Migration: data saved by v1.6 (flat "goals" array) must carry over
  await page.goto(BASE); await page.waitForSelector('.hero');
  await page.evaluate(() => {
    const s = JSON.parse(JSON.stringify(state)); // what v1.6 would have saved: no goalLists, a flat goals array
    delete s.goalLists;
    s.goals = [{ id: 'a', text: 'Pay off the Visa', done: true, doneAt: '2026-12-01' }, { id: 'b', text: 'Hit $100k net worth', done: false, doneAt: null }];
    localStorage.setItem('nwt.state.v1', JSON.stringify(s));
  });
  await page.reload(); await page.click('.tab[data-tab=goals]');
  const listNames = () => page.$$eval('.list-card .cat-name', (e) => e.map((x) => x.childNodes[0].textContent.trim()).join(','));
  assert(await listNames() === 'Goals,To do', 'old goals migrate into "Goals", with "To do" below');
  assert((await page.textContent('.list-card:has-text("Goals")')).includes('Hit $100k net worth') && (await page.textContent('.list-card:has-text("Goals")')).includes('Pay off the Visa'), 'existing goals (incl. achieved) kept');

  const todo = '.list-card:has(.cat-name:text-is("To do"))', goals = '.list-card:has(.cat-name:text-is("Goals"))';
  // --- To do: add several
  assert(!(await page.$(`${todo} [data-action=reorder-cat]`)), 'empty To do has no Reorder button');
  await page.fill(`${todo} .list-add input`, 'Call insurance'); await page.press(`${todo} .list-add input`, 'Enter');
  assert(await page.isVisible(`${todo} [data-action=reorder-cat]`), 'To do shows its own Reorder button, even with one item');
  await page.click(`${todo} [data-action=reorder-cat]`);
  assert((await page.textContent('#toast-root')).includes('Add another to-do first') && !(await page.$(`${todo} .reorder-row`)), 'with one to-do, Reorder says to add another instead of opening');
  for (const t of ['Rebalance 401k', 'Cancel gym membership']) {
    await page.fill(`${todo} .list-add input`, t); await page.press(`${todo} .list-add input`, 'Enter');
  }
  assert(await page.locator(`${todo} [data-action=edit-list-item]`).count() === 3, 'to-dos added to the To do list');
  assert(await page.evaluate(() => document.activeElement.closest('.list-add') && document.activeElement.closest('.list-card').textContent.includes('To do')), 'box stays focused for the next to-do');
  await page.click(`${todo} .list-add button`);
  assert(await page.locator(`${todo} [data-action=edit-list-item]`).count() === 3, 'empty to-do rejected');

  // --- Check off → compiled under Done
  await page.click(`${todo} .bill:has-text("Call insurance") .paid-btn`);
  assert((await page.textContent(`${todo} .done-toggle`)).includes('Done (1)'), 'checked to-do compiles under "Done (1)"');
  assert(/Done [A-Z][a-z]{2} \d/.test(await page.textContent(todo)), 'done date shown');
  assert((await page.textContent(`${goals} .done-toggle`)).includes('Achieved (1)'), 'goals still use "Achieved"');
  await page.click(`${todo} .done-toggle`);
  assert(!(await page.textContent(todo)).includes('Call insurance'), 'Done section collapses');
  await page.click(`${todo} .done-toggle`);

  // --- Reorder items within a list
  await page.click(`${todo} [data-action=reorder-cat]`);
  await page.screenshot({ path: `${OUT}/90-todo-reorder.png` });
  await page.click(`${todo} .reorder-row:has-text("Cancel gym") [data-dir="-1"]`);
  await page.click('[data-action=reorder-done]');
  const todoOrder = await page.$$eval(`${todo} .bill:not(.is-paid) .goal-text`, (e) => e.map((x) => x.textContent).join(','));
  assert(todoOrder === 'Cancel gym membership,Rebalance 401k', 'to-do items reordered: ' + todoOrder);

  // --- Reorder the lists themselves (move To do above Goals and back)
  await page.click(`${todo} [data-action=list-menu]`); await page.click('#ls-up');
  assert(await listNames() === 'To do,Goals', 'lists reorder: ' + await listNames());
  await page.click(`${todo} [data-action=list-menu]`); await page.click('#ls-down');
  assert(await listNames() === 'Goals,To do', 'and back: To do below Goals');

  // --- Move an item between lists via its edit sheet
  await page.click(`${todo} [data-action=edit-list-item]:has-text("Rebalance")`);
  await page.selectOption('#li-list', { label: 'Goals' }); await page.click('#li-form button[type=submit]');
  assert((await page.textContent(goals)).includes('Rebalance 401k') && !(await page.textContent(todo)).includes('Rebalance'), 'item moved from To do to Goals');

  // --- Custom list, clear completed, delete list
  await page.click('[data-action=add-list]'); await page.fill('#ls-name', 'Errands'); await page.click('#list-form button[type=submit]');
  assert(await listNames() === 'Goals,To do,Errands', 'new list added at the bottom');
  await page.click(`${todo} [data-action=list-menu]`); await page.click('#ls-clear'); await page.click('.dialog [data-r="1"]');
  assert(!(await page.locator(`${todo} .done-toggle`).count()), 'clear completed removes done to-dos');
  await page.click('.list-card:has-text("Errands") [data-action=list-menu]'); await page.click('#ls-del'); await page.click('.dialog [data-r="1"]');
  assert(await listNames() === 'Goals,To do', 'list deleted');

  // --- XSS + persistence + net worth untouched
  await page.fill(`${todo} .list-add input`, '<img src=x onerror="window.__x=1">'); await page.press(`${todo} .list-add input`, 'Enter');
  assert(!(await page.evaluate(() => window.__x)), 'item text is escaped');
  await page.reload(); await page.click('.tab[data-tab=goals]');
  assert(await listNames() === 'Goals,To do' && (await page.textContent(todo)).includes('Cancel gym membership'), 'everything persists after reopening');
  await page.screenshot({ path: `${OUT}/91-goals-lists.png`, fullPage: true });
  const fresh = await page.evaluate(() => normalizeState({}).goalLists.map((l) => l.name).join(','));
  assert(fresh === 'Goals,To do', 'new installs start with Goals + To do');
  console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'No console errors');
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
