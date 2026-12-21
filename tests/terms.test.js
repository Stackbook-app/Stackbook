// Part of the automated test suite. Run all suites with:  npm test
// Terms & privacy: the basic terms are always reachable from Settings → About, say the app is free,
// not advice, private and open source, give the contact email, and nothing blocks people from using the app.
const BASE = process.env.BASE_URL || 'http://localhost:8765/';
const { chromium, devices } = require('playwright');
const AXE = require.resolve('axe-core/axe.min.js');
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('  ✓', m); };

(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1, reducedMotion: 'reduce' })).newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(BASE); await p.waitForSelector('.hero');

  // ---- Nothing stands between a person and the app
  assert(await p.isVisible('#nw-total') && !(await p.$('#consent')), 'the app opens straight away (no sign-off screen)');

  // ---- Settings → About → Terms & privacy
  await p.click('[data-action=settings]'); await p.waitForTimeout(300);
  const about = await p.$$eval('.sheet .btn-block', (e) => e.map((x) => x.id));
  assert(about.indexOf('s-terms') > about.indexOf('s-suggest') && about.indexOf('s-terms') < about.indexOf('s-help'), 'Terms & privacy sits in About, under Send a suggestion');
  assert((await p.textContent('.sheet')).includes('Stackbook is free: no paid plans, ads or in-app purchases.'), 'Settings → About says the app is free');
  await p.click('#s-terms'); await p.waitForTimeout(300);
  assert((await p.textContent('.sheet h2')).trim() === 'Terms & privacy', 'Terms & privacy opens');
  const text = (await p.textContent('.sheet')).replace(/\s+/g, ' ');
  const must = [
    'There are no fees, paid plans, ads or in-app purchases.', "It isn't financial, investment, tax or legal advice.",
    "we can't promise it will be free of mistakes or never lose data", "we aren't responsible for losses",
    'Everything you enter is saved on this device. We never receive it, see it or sell it.', 'No sign-up, no analytics and no tracking cookies.',
    'open source under the MIT license', 'encrypted on your phone first', 'served by Cloudflare', 'Settings → Erase all data', 'Email stackbook12@gmail.com',
  ];
  const missing = must.filter((m) => !text.includes(m));
  assert(!missing.length, `covers: free, not advice, as is, losses, open source, data stays on the phone, no tracking, backups, hosting, deleting data, contact${missing.length ? ' — missing: ' + missing.join(' | ') : ''}`);
  assert(!/\[[A-Z][A-Z ,.]+\]/.test(text), 'no blanks left to fill in');
  assert(!/lawyer|attorney|counsel/i.test(await p.content()), 'no lawyer or legal-review wording anywhere in the app');
  await p.addScriptTag({ path: AXE });
  const v = await p.evaluate(async () => (await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } })).violations.map((x) => x.id));
  assert(v.length === 0, `Terms & privacy passes WCAG A/AA${v.length ? ': ' + v.join(', ') : ''}`);
  await p.keyboard.press('Escape');

  // ---- Free, and nothing hints at a paid version
  const page = await p.content();
  assert(!/currently free|paid plan(?!s, ads)|premium|subscription plan/i.test(page.replace(/no paid plans/gi, '')), 'nothing in the app suggests a future paid version');

  // ---- Not-advice notes stay where people read them
  await p.click('.tab[data-tab=strategy]');
  assert((await p.textContent('.intro')).includes('not financial advice'), 'Strategy starter rules labelled as not financial advice');

  // ---- Older saved data that had a sign-off record still loads cleanly
  const n = await p.evaluate(() => normalizeState({ settings: { consent: { version: '2026-12-draft', at: '2026-12-01T00:00:00Z' }, theme: 'light' } }).settings);
  assert(n.theme === 'light' && !('consent' in n), 'old sign-off records are dropped quietly; other settings kept');

  console.log(errs.length ? 'ERRORS: ' + errs.join('\n') : 'No console errors');
  assert(!errs.length, 'no console errors');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
