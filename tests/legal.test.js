// Part of the automated test suite. Run all suites with:  npm test
// Legal: Terms/Privacy stay hidden until LEGAL.ready, the shipped app never goes live with
// [PLACEHOLDERS], and the one-time "18+ and I agree" screen works and is accessible.
const BASE = process.env.BASE_URL || 'http://localhost:8765/';
const { chromium, devices } = require('playwright');
const AXE = require.resolve('axe-core/axe.min.js');
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('  ✓', m); };

(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1, reducedMotion: 'reduce' })).newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(BASE); await p.waitForSelector('.hero');

  // ---- Safety: never ship live legal pages that still contain placeholders
  const shipped = await p.evaluate(() => ({ ready: LEGAL.ready, left: legalPlaceholders() }));
  assert(!shipped.ready || shipped.left.length === 0, `legal pages are not live with placeholders (ready=${shipped.ready}, placeholders: ${shipped.left.join(' ') || 'none'})`);

  if (!shipped.ready) {
    assert(await p.isHidden('#consent'), 'not ready: no acceptance screen');
    await p.click('[data-action=settings]'); await p.waitForTimeout(300);
    assert(await p.locator('#s-terms').count() === 0, 'not ready: no Legal section in Settings');
    assert((await p.textContent('.sheet')).includes("doesn't give financial, investment or tax advice"), 'not-financial-advice note in Settings');
    assert((await p.textContent('.sheet')).includes('Stackbook is free: no paid plans, ads or in-app purchases.'), 'Settings → About says the app is free');
    await p.keyboard.press('Escape');
  }
  await p.click('.tab[data-tab=strategy]');
  assert((await p.textContent('.intro')).includes('not financial advice'), 'Strategy starter rules labelled as not financial advice');

  // ---- Preview the live behaviour with filled-in details
  await p.evaluate(() => Object.assign(LEGAL, { ready: true, operator: 'Example LLC', email: 'privacy@example.com', host: 'Cloudflare, Inc.', effective: 'January 1, 2027' }));
  assert((await p.evaluate(() => legalPlaceholders().length)) === 0, 'filled-in texts have no placeholders left');
  await p.evaluate(() => showConsentIfNeeded());
  assert(await p.isVisible('#consent'), 'acceptance screen appears');
  assert(await p.isDisabled('#consent-ok'), 'Continue disabled until the box is ticked');
  const terms = await p.evaluate(() => TERMS_MD());
  assert(terms.includes('18 years old') && terms.includes('State of New Jersey') && terms.includes('Not advice'), 'Terms: 18+, New Jersey law, not advice');
  assert(terms.includes('The App is free to use. There are no fees, paid plans, ads or in-app purchases.'), 'Terms say the app is free (no fees, paid plans, ads or in-app purchases)');
  const page = await p.content();
  assert(!/currently free|paid plan(?!s, ads)|premium|subscription plan/i.test(page.replace(/no paid plans/gi, '')), 'nothing in the app suggests a future paid version');
  const privacy = await p.evaluate(() => PRIVACY_MD());
  assert(privacy.includes('does not collect your data') && privacy.includes('under 13') && privacy.includes('Global Privacy Control'), 'Privacy: no collection, children, privacy signals');
  await p.click('#consent summary >> nth=0');
  await p.addScriptTag({ path: AXE });
  const v = await p.evaluate(async () => (await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } })).violations.map((x) => x.id));
  assert(v.length === 0, `acceptance screen passes WCAG A/AA${v.length ? ': ' + v.join(', ') : ''}`);
  await p.check('#consent-box'); await p.click('#consent-ok');
  assert(await p.isHidden('#consent'), 'accepting closes the screen');
  const consent = await p.evaluate(() => JSON.parse(localStorage.getItem('nwt.state.v1')).settings.consent);
  assert(consent && consent.version === (await p.evaluate(() => LEGAL.version)) && consent.at, 'acceptance saved with version and time');
  await p.evaluate(() => showConsentIfNeeded());
  assert(await p.isHidden('#consent'), 'not asked again for the same version');
  await p.evaluate(() => { LEGAL.version = '2027-06'; showConsentIfNeeded(); });
  assert((await p.textContent('#consent h2')) === 'Updated terms', 'asked again (as "Updated terms") when the version changes');
  await p.check('#consent-box'); await p.click('#consent-ok');

  await p.click('[data-action=settings]'); await p.waitForTimeout(300);
  await p.click('#s-privacy'); await p.waitForTimeout(300);
  assert((await p.textContent('.sheet')).includes('privacy@example.com'), 'Settings → Legal → Privacy Policy opens');
  console.log(errs.length ? 'ERRORS: ' + errs.join('\n') : 'No console errors');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
