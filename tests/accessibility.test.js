// Part of the automated test suite. Run all suites with:  npm test
// Accessibility: scans every tab and the main panels with axe-core (WCAG 2.0/2.1 A + AA rules)
// in both dark and light themes, with real data on screen. Any violation fails the suite.
const BASE = process.env.BASE_URL || 'http://localhost:8765/';
const { chromium, devices } = require('playwright');
const AXE = require.resolve('axe-core/axe.min.js');
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('  ✓', m); };

(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1, reducedMotion: 'reduce' })).newPage();
  await p.goto(BASE); await p.waitForSelector('.hero');
  const problems = [];

  /** Run axe on the current screen; collect violations with a readable label. */
  const scan = async (label) => {
    await p.waitForTimeout(80);
    await p.addScriptTag({ path: AXE }).catch(() => {});
    const res = await p.evaluate(async () => {
      const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }, resultTypes: ['violations'] });
      return r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 4).map((n) => `${n.target.join(' ')} :: ${(n.failureSummary || '').split('\n').slice(1, 2).join(' ').trim()}`) }));
    });
    res.forEach((v) => problems.push({ label, ...v }));
    assert(res.length === 0, `${label}: no WCAG A/AA violations${res.length ? ` (found: ${res.map((v) => v.id).join(', ')})` : ''}`);
  };
  const soft = async (label) => { try { await scan(label); } catch (e) { console.log('  ✗', e.message.replace('ASSERT: ', '')); } };

  // ---- realistic data on every tab
  const set = async (n, v) => { await p.click(`.item:has-text("${n}")`); await p.fill('#f-value', v); await p.click('#item-form button[type=submit]'); };
  await set('Checking', '5250.75'); await set('Brokerage', '40000');
  await p.click('.tab[data-tab=debts]'); await p.fill('#debt-add [name=name]', 'Visa'); await p.fill('#debt-add [name=balance]', '1200'); await p.press('#debt-add [name=balance]', 'Enter');
  await p.click('.tab[data-tab=bills]'); await p.click('[data-action=add-bill]'); await p.fill('#b-name', 'Rent'); await p.fill('#b-amount', '1650'); await p.click('#bill-form button[type=submit]');
  await p.click('.tab[data-tab=trades]'); await p.fill('#qa-form [name=ticker]', 'AAPL'); await p.fill('#qa-form [name=amount]', '125.5'); await p.press('#qa-form [name=amount]', 'Enter');
  await p.fill('#qa-form [name=ticker]', 'TSLA'); await p.click('#qa-form .seg[data-group=sign] button[data-value=loss]'); await p.fill('#qa-form [name=amount]', '40'); await p.press('#qa-form [name=amount]', 'Enter');
  await p.click('.tab[data-tab=goals]'); await p.fill('.list-card .list-add input', 'Hit $100k'); await p.press('.list-card .list-add input', 'Enter');
  await p.click('.list-card .paid-btn');
  await p.click('.tab[data-tab=workout]'); await p.fill('#wk-add [name=name]', 'Squat'); await p.fill('#wk-add [name=sets]', '5'); await p.fill('#wk-add [name=reps]', '5'); await p.fill('#wk-add [name=weight]', '225'); await p.click('#wk-add button[type=submit]');
  await p.click('.tab[data-tab=calendar]'); await p.click('.cal-agenda [data-action=cal-add]'); await p.fill('#ev-form [name=title]', 'Dentist'); await p.fill('#ev-form [name=time]', '09:30'); await p.click('#ev-form button[type=submit]');
  await p.click('.cal-agenda [data-action=cal-add]'); await p.fill('#ev-form [name=title]', 'Gym'); await p.selectOption('#ev-form [name=repeat]', 'weekly'); await p.click('#ev-form button[type=submit]');
  await p.click('.tab[data-tab=workout]');
  await p.fill('#wk-add [name=name]', 'Run'); await p.click('#wk-add .seg button[data-value=time]'); await p.fill('#wk-add [name=minutes]', '25'); await p.click('#wk-add button[type=submit]');
  await p.keyboard.press('Escape');

  for (const theme of ['dark', 'light']) {
    await p.evaluate((t) => { state.settings.theme = t; applyTheme(); }, theme);
    for (const t of ['networth', 'strategy', 'trades', 'goals', 'bills', 'debts', 'workout', 'calendar']) {
      await p.click(`.tab[data-tab=${t}]`);
      await soft(`${theme} · ${t} tab`);
    }
    await p.click('.tab[data-tab=networth]');
    await p.click('#btn-hide'); await soft(`${theme} · net worth hidden`); await p.click('#btn-hide');
    await p.click('.tab[data-tab=workout]'); await p.click('.wk-day:not([aria-pressed=true]) >> nth=0'); await p.click('[data-action=wk-skip]');
    if (await p.$('[data-action=wk-notes-open]')) await p.click('[data-action=wk-notes-open]'); await p.fill('#wk-notes-ta', 'Rest');
    await soft(`${theme} · workout skip day + notes`); await p.click('[data-action=wk-skip]');
    await p.click('.wk-day.today');
    await p.click('[data-action=edit-workout] >> nth=0'); await soft(`${theme} · edit exercise panel`); await p.keyboard.press('Escape');
    await p.click('.tab[data-tab=calendar]');
    for (const v of ['day', 'year', 'month']) { await p.click(`.seg[data-group=calView] button[data-value=${v}]`); await soft(`${theme} · calendar ${v} view`); }
    await p.click('.cal-agenda [data-action=cal-add]'); await soft(`${theme} · add event panel`); await p.keyboard.press('Escape');
    await p.click('[data-action=settings]'); await p.click('#s-tabs'); await p.click('#tab-order button[data-show=trades]');
    await soft(`${theme} · rearrange tabs (one switched off)`); await p.click('#tab-order button[data-show=trades]'); await p.keyboard.press('Escape');
    await p.click('.tab[data-tab=networth]');
    await p.click('[data-action=settings]'); await soft(`${theme} · settings`);
    await p.click('#s-look'); await p.click('.swatch[data-accent=purple]'); await soft(`${theme} · appearance panel`);
    await p.click('.swatch[data-accent=blue]'); await p.keyboard.press('Escape'); await p.click('[data-action=settings]');
    await p.click('#s-changelog'); await soft(`${theme} · changelog`); await p.keyboard.press('Escape');
    await p.click('.item:has-text("Checking")'); await soft(`${theme} · edit value panel`); await p.keyboard.press('Escape');
    await p.click('.tab[data-tab=networth]'); await p.click('.cat:has-text("Cash") [data-action=reorder-cat]'); await soft(`${theme} · reorder mode`); await p.click('[data-action=reorder-done]');
  }
  // dialog + lock screen (dark)
  await p.evaluate(() => { state.settings.theme = 'dark'; applyTheme(); });
  await p.click('.item:has-text("Checking")'); await p.click('#f-del'); await soft('confirm dialog'); await p.click('.dialog [data-r="0"]'); await p.keyboard.press('Escape');
  await p.evaluate(() => { Object.assign(state.settings, { pinSalt: 's', pinHash: pinHashOf('1234', 's'), pinLength: 4 }); showLock(); });
  await soft('PIN lock screen');

  if (problems.length) {
    console.log('\nDetails:');
    const seen = new Set();
    problems.forEach((v) => v.nodes.forEach((n) => { const k = v.id + n.split(' :: ')[1]; if (seen.has(k)) return; seen.add(k); console.log(`- [${v.impact}] ${v.id} (${v.label}): ${n}`); }));
    process.exit(1);
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
