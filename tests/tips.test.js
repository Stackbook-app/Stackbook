// Part of the automated test suite. Run all suites with:  npm test
// First-time tip: new users see "hide the tabs you don't need" on Net Worth once; "Choose tabs" opens
// Settings → Rearrange tabs, "Got it" closes it for good; people who already use the app never see it.
const BASE = process.env.BASE_URL || 'http://localhost:8765/';
const { chromium, devices } = require('playwright');
const AXE = require.resolve('axe-core/axe.min.js');
const OUT = require('path').join(__dirname, 'output');
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('  ✓', m); };

(async () => {
  const b = await chromium.launch();
  const errs = [];
  const fresh = async () => {
    const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, reducedMotion: 'reduce' });
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    await p.goto(BASE); await p.waitForSelector('.hero');
    return { ctx, p };
  };

  // ---- a new user: tip shows; Got it closes it for good
  let { ctx, p } = await fresh();
  assert(await p.isVisible('.notice.tip') && (await p.textContent('.notice.tip')).includes("Don't need every tab? Hide the ones you won't use"), 'new user: the tip shows on Net Worth');
  await p.screenshot({ path: `${OUT}/t1-tip.png` });
  await p.addScriptTag({ path: AXE });
  const v = await p.evaluate(async () => (await axe.run('.notice.tip', { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } })).violations.map((x) => x.id));
  assert(!v.length, `the tip passes WCAG A/AA${v.length ? ': ' + v.join(', ') : ''}`);
  for (const t of ['calendar', 'goals', 'bills']) { await p.click(`.tab[data-tab=${t}]`); assert(!(await p.$('.notice.tip')), `not repeated on ${t}`); }
  await p.click('.tab[data-tab=networth]');
  await p.click('.item:has-text("Checking")'); await p.fill('#f-value', '1500'); await p.click('#item-form button[type=submit]');
  assert(await p.isVisible('.notice.tip'), 'still there after entering data, until dismissed');
  assert((await p.textContent('.notice')).includes('backed up'), 'the backup reminder stays the first notice');
  await p.click('[data-action=tip-dismiss]');
  assert(!(await p.$('.notice.tip')), 'Got it closes the tip');
  await p.reload(); await p.waitForSelector('.hero');
  assert(!(await p.$('.notice.tip')), 'and it stays closed after reopening');
  await ctx.close();

  // ---- another new user: Choose tabs opens Rearrange tabs and counts as seen
  ({ ctx, p } = await fresh());
  await p.click('[data-action=tip-tabs]'); await p.waitForTimeout(250);
  assert((await p.textContent('.sheet h2')).trim() === 'Rearrange tabs' && await p.isVisible('#tab-order button[data-show=trades]'), 'Choose tabs opens Rearrange tabs with the on/off switches');
  await p.click('#tab-order button[data-show=trades]'); await p.keyboard.press('Escape');
  assert(!(await p.$('.notice.tip')) && await p.isHidden('.tab[data-tab=trades]'), 'tip gone; the tab they switched off is hidden');
  await ctx.close();

  // ---- opening Rearrange tabs from Settings also counts
  ({ ctx, p } = await fresh());
  await p.click('[data-action=settings]'); await p.click('#s-tabs'); await p.keyboard.press('Escape');
  assert(!(await p.$('.notice.tip')), 'opening Rearrange tabs from Settings dismisses the tip too');

  // ---- people who already use the app never see it
  const k = await p.evaluate(() => {
    const t = (s) => normalizeState(s).ui.tipTabs;
    return {
      existing: t({ categories: [{ name: 'Cash', items: [{ name: 'Checking', value: 2500 }] }], ui: { tab: 'networth' } }),
      existingDebtOnly: t({ categories: [], debts: [{ name: 'Visa', balance: 300 }] }),
      emptySaved: t({ categories: [{ name: 'Cash', items: [{ name: 'Checking', value: 0 }] }] }),
      keptFalse: t({ ui: { tipTabs: false } }), keptTrue: t({ categories: [{ name: 'Cash', items: [{ name: 'A', value: 9 }] }], ui: { tipTabs: true } }),
    };
  });
  assert(k.existing === false && k.existingDebtOnly === false, 'existing users with data (saved before this tip) never see it');
  assert(k.emptySaved === true, 'someone who opened the app but entered nothing yet still gets it');
  assert(k.keptFalse === false && k.keptTrue === true, 'a saved choice is kept as is');
  await ctx.close();

  console.log(errs.length ? 'ERRORS: ' + errs.join('\n') : 'No console errors');
  assert(!errs.length, 'no console errors');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
