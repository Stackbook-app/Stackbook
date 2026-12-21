// Part of the automated test suite. Run all suites with:  npm test
// BASE_URL (set by tests/run-all.js) is where the app is served; screenshots go to tests/output/.
const BASE = process.env.BASE_URL || 'http://localhost:8765/';
const { chromium, devices } = require('playwright');
const OUT = require('path').join(__dirname, 'output');
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('  ✓', m); };
const MONEY = /\$\s?\d/;
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto(BASE); await p.waitForSelector('.hero');
  const tab = (t) => p.click(`.tab[data-tab=${t}]`);
  const view = () => p.textContent('#view');
  // ---- some data on every tab
  const set = async (n, v) => { await p.click(`.item:has-text("${n}")`); await p.fill('#f-value', v); await p.click('#item-form button[type=submit]'); };
  await set('Checking', '5250.75'); await set('Brokerage', '40000');
  await tab('debts'); await p.fill('#debt-add [name=name]', 'Visa'); await p.fill('#debt-add [name=balance]', '1200'); await p.press('#debt-add [name=balance]', 'Enter');
  await tab('bills'); await p.click('[data-action=add-bill]'); await p.fill('#b-name', 'Rent'); await p.fill('#b-amount', '1650'); await p.click('#bill-form button[type=submit]');
  await tab('trades'); await p.fill('#qa-form [name=ticker]', 'AAPL'); await p.fill('#qa-form [name=amount]', '125.5'); await p.press('#qa-form [name=amount]', 'Enter');
  await tab('goals'); await p.fill('.list-card:has(.cat-name:text-is("Goals")) .list-add input', 'Hit $100k net worth'); await p.press('.list-card:has(.cat-name:text-is("Goals")) .list-add input', 'Enter');

  // ---- eye on every tab, each independent
  for (const t of ['networth', 'strategy', 'trades', 'goals', 'bills', 'debts']) { await tab(t); assert(await p.isVisible('#btn-hide'), `eye button on ${t}`); }
  await tab('workout'); assert(await p.isHidden('#btn-hide'), 'no eye button on Workout (no dollar amounts)');
  await tab('calendar'); assert(await p.isVisible('#btn-hide'), 'eye button on Calendar (bill amounts)');
  for (const t of ['networth', 'trades', 'bills', 'debts', 'goals', 'strategy']) {
    await tab(t);
    assert(MONEY.test(await view()), `${t}: amounts visible before`);
    await p.click('#btn-hide');
    assert(!MONEY.test(await view()), `${t}: no dollar amounts after tapping the eye`);
  }
  await tab('goals'); assert((await p.textContent('.list-card')).includes('Hit $ •••••• net worth'), 'goal text "$100k" masked inside the sentence');
  await tab('networth'); assert(!/\d+%/.test(await view()), 'net worth percentages hidden');
  await p.screenshot({ path: `${OUT}/b0-trades-hidden.png` });

  // ---- persistence + independence
  await p.reload(); await p.waitForSelector('.hero');
  for (const t of ['networth', 'trades', 'bills', 'debts']) { await tab(t); assert(!MONEY.test(await view()), `${t}: stays hidden after reopening`); }
  await tab('trades'); await p.click('#btn-hide');
  assert(MONEY.test(await view()), 'trades shown again');
  await tab('bills'); assert(!MONEY.test(await view()), 'bills still hidden (tabs are independent)');
  await tab('networth'); assert((await p.textContent('#nw-total')).trim() === '$ ••••••', 'net worth still hidden');
  await tab('debts'); await p.click('#btn-hide');
  const debtsView = await view();
  assert(debtsView.includes('−$1,200.00') && debtsView.includes('$ ••••••'), 'Debts shown, but its net-worth figure stays hidden while Net Worth is hidden');
  // and the other way round: debts hidden on the Debts tab → hidden on Net Worth too
  await p.click('#btn-hide'); await tab('networth'); await p.click('#btn-hide');
  const hero = (await p.textContent('#view .hero')).replace(/\s+/g, ' ');
  assert(hero.includes('Debts $ ••••••') && !hero.includes('1,200') && hero.includes('$45,250.75') && (await p.textContent('#nw-total')).trim() === '$44,050.75', 'Debts hidden → the debt total on Net Worth is hidden too (assets and net worth still shown)');
  await tab('debts'); await p.click('#btn-hide'); await tab('networth');
  assert((await p.textContent('#view .hero')).includes('−$1,200.00'), 'showing Debts again shows the debt total on Net Worth');
  await p.click('#btn-hide'); await tab('debts');
  // editing still works while hidden
  await tab('networth'); await p.click('.item:has-text("Checking")');
  assert(await p.inputValue('#f-value') === '5250.75', 'editing still works while hidden');
  await p.click('.sheet [data-close].icon-btn');
  // migration of the old single flag
  const mig = await p.evaluate(() => JSON.stringify(normalizeState({ ui: { hideAmounts: true } }).ui.hidden));
  assert(mig === '{"networth":true}', 'old "hide amounts" setting carries over to Net Worth');
  await p.click('#btn-hide');
  assert((await p.textContent('#nw-total')).trim() === '$44,050.75', 'tap again shows amounts ($45,250.75 assets − $1,200 Visa)');

  // ---- About (with What's new and Send a suggestion) sits above Help
  await p.click('[data-action=settings]');
  const sections = await p.$$eval('.sheet .section-title', (e) => e.map((x) => x.textContent));
  assert(sections.indexOf('About') === sections.indexOf('Help') - 1, 'Settings: About comes right before Help');
  const mail = await p.getAttribute('#s-suggest', 'href');
  const u = new URL(mail), appVer = await p.evaluate(() => APP_VERSION);
  assert(u.protocol === 'mailto:' && u.pathname === 'stackbook12@gmail.com' && u.searchParams.get('subject') === `Stackbook suggestion (v${appVer})` && u.searchParams.get('body').includes(`App version ${appVer}`),
    'Send a suggestion: opens an email to stackbook12@gmail.com with the subject and version filled in');
  assert(await p.$eval('#s-suggest', (a) => a.previousElementSibling.id === 's-changelog') && (await p.textContent('.sheet')).includes('message to stackbook12@gmail.com'), 'the button sits under What\'s new and shows the address');
  await p.keyboard.press('Escape');

  // ---- guides + changelog in Settings
  await p.click('[data-action=settings]');
  await p.click('#s-help');
  const help = await p.textContent('.sheet');
  assert(['Net Worth', 'Strategy', 'Trades', 'Goals', 'Bills', 'Debts', 'Eye', 'Rearrange tabs', 'backup file', 'not financial advice'].every((w) => help.includes(w)), 'How to use: covers every tab + key features');
  await p.screenshot({ path: `${OUT}/b1-help.png` });
  await p.click('.sheet [data-close].icon-btn'); await p.click('[data-action=settings]');
  await p.click('#s-share-guide');
  const share = await p.textContent('.sheet');
  assert(share.includes(BASE) && share.includes('Add to Home Screen') && share.includes('same passphrase') && share.includes('Restore points'), 'Share guide: link, install, backup, new phone, undo');
  assert(!share.includes('<strong>') && !(await p.innerHTML('.sheet')).includes('**'), 'guide markdown renders cleanly');
  await p.screenshot({ path: `${OUT}/b2-share-guide.png` });
  await p.evaluate(() => { navigator.share = undefined; navigator.clipboard.writeText = async (t) => { window.__sent = t; }; });
  await p.click('#g-send');
  const sent = await p.evaluate(() => window.__sent);
  assert(sent && sent.includes(BASE) && !sent.includes('**') && sent.includes('INSTALL IT'), 'Send these instructions: plain text with the link');
  assert(!sent.includes('5250') && !sent.includes('Rent'), 'sent instructions contain none of your data');
  await p.click('.sheet [data-close].icon-btn'); await p.click('[data-action=settings]');
  await p.click('#s-changelog');
  const log = await p.textContent('.sheet');
  const ver = await p.evaluate(() => APP_VERSION);
  const firstEntry = await p.evaluate(() => CHANGELOG[0][0]);
  const badDates = await p.evaluate(() => CHANGELOG.filter(([, when]) => !/^[A-Z][a-z]{2} \d{1,2}, \d{4}$/.test(when) || isNaN(new Date(when))).map(([v]) => v));
  assert(badDates.length === 0, `every changelog entry has a full date like "Dec 21, 2026"${badDates.length ? ' (fix: ' + badDates.join(', ') + ')' : ''}`);
  assert(firstEntry === ver, `newest changelog entry matches the app version (${ver}); add a CHANGELOG entry when you bump APP_VERSION`);
  assert(log.includes(`v${ver}`) && log.includes('Latest') && log.includes('v1.0.0') && log.includes(`You're on version ${ver}`), 'changelog lists every version, newest first');
  await p.screenshot({ path: `${OUT}/b3-changelog.png` });
  console.log(errs.length ? 'ERRORS: ' + errs.join('\n') : 'No console errors');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
