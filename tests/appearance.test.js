// Part of the automated test suite. Run all suites with:  npm test
// Appearance (Settings → Customize appearance): theme incl. Auto (follows the phone), pure black, accent colors,
// text size, reset. Every accent color must keep WCAG AA contrast in dark, black and light.
const BASE = process.env.BASE_URL || 'http://localhost:8765/';
const { chromium, devices } = require('playwright');
const AXE = require.resolve('axe-core/axe.min.js');
const OUT = require('path').join(__dirname, 'output');
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('  ✓', m); };

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto(BASE); await p.waitForSelector('.hero');
  const css = (v) => p.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), v);
  const meta = () => p.getAttribute('meta[name=theme-color]', 'content');

  // ---- the button sits above "Rearrange tabs"
  await p.click('[data-action=settings]'); await p.waitForTimeout(200);
  const order = await p.$$eval('.sheet button.btn-block', (e) => e.map((x) => x.id));
  assert(order.indexOf('s-look') >= 0 && order.indexOf('s-look') === order.indexOf('s-tabs') - 1, '"Customize appearance…" is right above "Rearrange tabs…"');
  await p.click('#s-look'); await p.waitForTimeout(200);
  assert((await p.textContent('.sheet h2')).trim() === 'Appearance', 'opens the Appearance panel');
  assert(await p.$$eval('.swatch', (e) => e.length) === 7 && (await p.getAttribute('.swatch[data-accent=blue]', 'aria-checked')) === 'true', '7 accent colors, Blue selected by default');

  // ---- accent color
  await p.click('.swatch[data-accent=teal]');
  assert((await css('--accent')) === '#0f766e' && (await css('--accent-text')) === '#5eead4', 'teal applies right away (buttons + links)');
  assert((await p.getAttribute('.swatch[data-accent=teal]', 'aria-checked')) === 'true' && (await p.getAttribute('.swatch[data-accent=blue]', 'aria-checked')) === 'false', 'selected swatch is marked');

  // ---- pure black
  await p.click('#look-black');
  assert((await css('--bg')) === '#000000' && (await meta()) === '#000000' && (await p.getAttribute('#look-black', 'aria-checked')) === 'true', 'pure black background + black status bar');
  await p.click('.sheet .seg[data-group=theme] button[data-value=light]');
  assert((await p.getAttribute('html', 'data-theme')) === 'light' && (await css('--bg')) === '#f2f4f7' && (await css('--accent-text')) === '#0f766e', 'light mode ignores pure black and uses the light link color');

  // ---- match phone
  await p.click('.sheet .seg[data-group=theme] button[data-value=auto]');
  await p.emulateMedia({ colorScheme: 'dark' }); await p.waitForTimeout(100);
  assert((await p.getAttribute('html', 'data-theme')) === 'dark' && (await css('--bg')) === '#000000', 'Auto: phone in dark → dark (pure black)');
  await p.emulateMedia({ colorScheme: 'light' }); await p.waitForTimeout(100);
  assert((await p.getAttribute('html', 'data-theme')) === 'light', 'Auto: follows the phone switching to light, live');

  // ---- text size
  await p.click('.sheet .seg[data-group=textSize] button[data-value=larger]');
  assert((await p.evaluate(() => getComputedStyle(document.documentElement).fontSize)) === '20px', 'Larger text: 125% (20px)');
  // One line of text fits the 40px button; a wrapped label makes it taller
  const segs = await p.$$eval('.sheet .seg button', (e) => e.map((x) => [x.textContent.trim(), Math.round(x.getBoundingClientRect().height)]));
  const wrapped = segs.filter(([, h]) => h > 44).map(([t]) => t);
  assert(!wrapped.length && segs.slice(0, 3).map(([t]) => t).join() === 'Auto,Dark,Light', `theme and text-size buttons stay on one line at Larger text (Auto · Dark · Light)${wrapped.length ? ': wrapped ' + wrapped.join(', ') : ''}`);
  await p.screenshot({ path: `${OUT}/c1-appearance.png` });
  await p.keyboard.press('Escape');
  const tabFont = await p.$eval('.tabbar .tab', (e) => getComputedStyle(e).fontSize);
  const tooWide = await p.$$eval('.tabbar .tab', (e) => e.filter((t) => t.querySelector('span').getBoundingClientRect().width > t.getBoundingClientRect().width - 1).map((t) => t.dataset.tab));
  assert(parseFloat(tabFont) <= 9.5 && !tooWide.length, `bottom bar labels don't grow with Text size, so all 8 fit (${tabFont})${tooWide.length ? ': too wide ' + tooWide.join() : ''}`);
  const over = [];
  for (const t of ['networth', 'strategy', 'trades', 'goals', 'bills', 'debts', 'workout']) {
    await p.click(`.tab[data-tab=${t}]`);
    if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) over.push(t);
  }
  assert(!over.length, `no sideways scrolling on any tab at Larger text${over.length ? ': ' + over.join() : ''}`);
  await p.click('.tab[data-tab=networth]'); await p.screenshot({ path: `${OUT}/c2-larger-text.png` });

  // ---- kept after reopening; Settings' Theme row has Auto too
  await p.reload(); await p.waitForSelector('#view .card');
  const st = await p.evaluate(() => ({ ...state.settings }));
  assert(st.theme === 'auto' && st.black && st.accent === 'teal' && st.textSize === 'larger' && (await css('--accent')) === '#0f766e', 'all choices kept after reopening');
  await p.click('[data-action=settings]'); await p.waitForTimeout(200);
  assert((await p.getAttribute('.sheet .seg[data-group=theme] button[data-value=auto]', 'aria-pressed')) === 'true', 'Settings → Theme shows Auto selected');
  await p.click('.sheet .seg[data-group=theme] button[data-value=dark]');
  assert((await p.getAttribute('html', 'data-theme')) === 'dark', 'Settings → Theme → Dark still works');

  // ---- reset
  await p.click('#s-look'); await p.waitForTimeout(200); await p.click('#look-reset');
  const r = await p.evaluate(() => ({ ...state.settings }));
  assert(r.theme === 'dark' && !r.black && r.accent === 'blue' && r.textSize === 'standard' && (await css('--accent')) === '#2563eb' && (await p.evaluate(() => getComputedStyle(document.documentElement).fontSize)) === '16px', 'Reset to default: dark, blue, standard text');
  await p.keyboard.press('Escape');

  // ---- bad saved values are repaired
  const n = await p.evaluate(() => normalizeState({ settings: { theme: 'neon', black: 'yes', accent: 'rainbow', textSize: 'huge' } }).settings);
  assert(n.theme === 'dark' && n.black === true && n.accent === 'blue' && n.textSize === 'standard', 'unknown theme/accent/size fall back to defaults');

  // ---- every accent keeps WCAG AA contrast (dark, pure black, light) on a busy screen
  await p.click('.item:has-text("Checking")'); await p.fill('#f-value', '2500'); await p.fill('#f-rate', '4'); await p.click('#item-form button[type=submit]');
  await p.addScriptTag({ path: AXE });
  const failing = [];
  for (const accent of ['blue', 'purple', 'pink', 'orange', 'green', 'teal', 'slate']) {
    for (const [theme, black] of [['dark', false], ['dark', true], ['light', false]]) {
      await p.evaluate(([a, t, k]) => { Object.assign(state.settings, { accent: a, theme: t, black: k }); applyTheme(); render(); }, [accent, theme, black]);
      for (const where of ['networth', 'settings']) {
        if (where === 'settings') { await p.click('[data-action=settings]'); await p.waitForTimeout(80); }
        const v = await p.evaluate(async () => (await axe.run(document, { runOnly: { type: 'rule', values: ['color-contrast'] } })).violations.flatMap((x) => x.nodes.map((nd) => nd.target.join(' '))));
        if (v.length) failing.push(`${accent}/${theme}${black ? '+black' : ''}/${where}: ${v.slice(0, 3).join(', ')}`);
        if (where === 'settings') await p.keyboard.press('Escape');
      }
    }
  }
  assert(!failing.length, `all 7 accents pass contrast in dark, pure black and light (42 screens)${failing.length ? ': ' + failing.join(' | ') : ''}`);

  console.log(errs.length ? 'ERRORS: ' + errs.join('\n') : 'No console errors');
  assert(!errs.length, 'no console errors');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
