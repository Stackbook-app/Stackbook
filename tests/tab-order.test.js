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
  await p.click('.tab[data-tab=debts]'); await p.fill('#debt-add [name=name]', 'Visa'); await p.fill('#debt-add [name=balance]', '900'); await p.press('#debt-add [name=balance]', 'Enter'); await p.click('.tab[data-tab=networth]');
  const order = () => p.$$eval('.tabbar .tab', (e) => e.map((x) => x.dataset.tab).join(','));
  const geometry = () => p.evaluate(() => {
    const bar = document.querySelector('.tabbar').getBoundingClientRect();
    const tabs = [...document.querySelectorAll('.tabbar .tab')].map((t) => { const r = t.getBoundingClientRect(); const cs = getComputedStyle(t); return `${Math.round(r.width)}x${Math.round(r.height)}@${cs.fontSize}`; });
    return `bar ${Math.round(bar.top)}/${Math.round(bar.height)} | ${tabs.join(' ')}`;
  });
  assert(await order() === 'networth,calendar,goals,bills,debts,workout,strategy,trades', 'default order: Net Worth, Calendar, Goals, Bills, Debts, Workout, Strategy, Trades');
  const geoBefore = await geometry();
  await p.screenshot({ path: `${OUT}/a0-bar-before.png`, clip: { x: 0, y: 600, width: 390, height: 64 } });

  await p.click('[data-action=settings]'); await p.click('#s-tabs');
  await p.screenshot({ path: `${OUT}/a1-tab-sheet.png` });
  // Move Debts to 2nd position, Goals to the far right
  for (let k = 0; k < 3; k++) await p.click('#tab-order button[data-k=debts][data-dir="-1"]');
  for (let k = 0; k < 4; k++) await p.click('#tab-order button[data-k=goals][data-dir="1"]');
  assert(await order() === 'networth,debts,calendar,bills,workout,strategy,trades,goals', 'bar re-ordered live: ' + await order());
  assert(await p.isDisabled('#tab-order button[data-k=networth][data-dir="-1"]') && await p.isDisabled('#tab-order button[data-k=goals][data-dir="1"]'), 'end arrows disabled');
  await p.click('.sheet [data-close].icon-btn');
  assert(await geometry() === geoBefore, 'tab bar looks identical (same sizes/position/font): ' + geoBefore);
  await p.screenshot({ path: `${OUT}/a2-bar-after.png`, clip: { x: 0, y: 600, width: 390, height: 64 } });

  await p.reload(); await p.waitForSelector('.hero');
  assert(await order() === 'networth,debts,calendar,bills,workout,strategy,trades,goals', 'order kept after reopening');
  await p.click('.tab[data-tab=debts]');
  assert((await p.textContent('#title')) === 'Debts' && (await p.getAttribute('.tab[data-tab=debts]', 'aria-selected')) === 'true', 'tabs still switch correctly');
  // Older saved data without tabOrder / with junk → safe default
  const fixed = await p.evaluate(() => [normalizeState({}).ui.tabOrder.join(), normalizeState({ ui: { tabOrder: ['debts', 'bogus', 'debts'] } }).ui.tabOrder.join()]);
  assert(fixed[0] === 'networth,calendar,goals,bills,debts,workout,strategy,trades', 'data without an order gets the default order');
  assert(fixed[1] === 'debts,networth,calendar,goals,bills,workout,strategy,trades', 'bad saved order is repaired, no tab lost');
  // ---- Upgrading people who already use the app
  const up = await p.evaluate(() => {
    const ord = (ui) => normalizeState({ ui }).ui.tabOrder.join();
    const old = ['networth', 'strategy', 'trades', 'goals', 'bills', 'debts', 'workout', 'calendar'];
    return {
      untouched: ord({ tabOrder: old }), untouchedOlder: ord({ tabOrder: old.slice(0, 6) }), untouchedV22: ord({ tabOrder: old.slice(0, 7) }),
      custom: ord({ tabOrder: ['strategy', 'networth', 'trades', 'goals', 'bills', 'debts'] }),
      chosenLater: ord({ tabOrder: old, tabOrderV: 2 }),
      off: normalizeState({ ui: { tabOrder: old, tabsOff: ['trades', 'strategy'] } }).ui.tabsOff.join(),
      once: normalizeState(normalizeState({ ui: { tabOrder: old } })).ui.tabOrderV,
    };
  });
  assert(up.untouched === 'networth,calendar,goals,bills,debts,workout,strategy,trades' && up.untouchedOlder === up.untouched && up.untouchedV22 === up.untouched, 'never rearranged (v2.0 – v2.3 default) → moves to the new default');
  assert(up.custom === 'strategy,networth,trades,goals,bills,debts,calendar,workout', 'an order someone arranged is kept; new tabs are added at the end');
  assert(up.chosenLater === 'networth,strategy,trades,goals,bills,debts,workout,calendar' && up.once === 2, 'the move happens once: choosing the old order later is respected');
  assert(up.off === 'trades,strategy', 'switched-off tabs stay off after the move');
  // ---- Switch tabs off and on
  const visible = () => p.$$eval('.tabbar .tab', (e) => e.filter((x) => !x.hidden).map((x) => x.dataset.tab).join(','));
  await p.click('[data-action=settings]'); await p.click('#s-tabs');
  await p.click('#tab-order button[data-show=strategy]'); await p.click('#tab-order button[data-show=debts]');
  assert(await visible() === 'networth,calendar,bills,workout,trades,goals', 'switched-off tabs leave the bottom bar: ' + await visible());
  assert((await p.getAttribute('#tab-order button[data-show=debts]', 'aria-checked')) === 'false' && (await p.textContent('#tab-order li:has([data-show=debts])')).includes('Hidden'), 'switch shows off + "Hidden"');
  await p.screenshot({ path: `${OUT}/a3-tabs-off.png` });
  await p.click('.sheet [data-close].icon-btn');
  assert((await p.textContent('#title')) === 'Net Worth', 'switching off the open tab (Debts) moves to the first visible tab');
  await p.reload(); await p.waitForSelector('#view .card');
  assert(await visible() === 'networth,calendar,bills,workout,trades,goals', 'hidden tabs stay hidden after reopening');
  assert((await p.textContent('#title')) === 'Net Worth', 'reopens on a visible tab');
  assert(await p.evaluate(() => state.debts.length === 1 && state.debts[0].name === 'Visa'), 'a hidden tab keeps its data');
  await p.click('[data-action=settings]'); await p.click('#s-tabs');
  for (const k of ['networth', 'trades', 'bills', 'workout', 'calendar']) await p.click(`#tab-order button[data-show=${k}]`);
  assert(await visible() === 'goals', 'can go down to a single tab');
  await p.click('#tab-order button[data-show=goals]');
  assert(await visible() === 'goals' && (await p.textContent('#toast-root')).includes('at least one tab'), 'the last tab can\'t be switched off');
  const allOff = await p.evaluate(() => normalizeState({ ui: { tabsOff: ['networth', 'strategy', 'trades', 'goals', 'bills', 'debts', 'workout', 'calendar', 'bogus'] } }).ui.tabsOff.length);
  assert(allOff === 0, 'saved data with every tab off is repaired (all on)');
  await p.click('#tab-reset');
  assert(await order() === 'networth,calendar,goals,bills,debts,workout,strategy,trades' && await visible() === await order(), 'reset restores the original order with all tabs on');
  console.log(errs.length ? 'ERRORS: ' + errs.join('\n') : 'No console errors');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
