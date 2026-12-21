// Part of the automated test suite. Run all suites with:  npm test
// BASE_URL (set by tests/run-all.js) is where the app is served; screenshots go to tests/output/.
const BASE = process.env.BASE_URL || 'http://localhost:8765/';
const { chromium, devices } = require('playwright');
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('  ✓', m); };
(async () => {
  const b = await chromium.launch();
  const dev = devices['iPhone 15 Pro'] || devices['iPhone 13'];
  const p = await (await b.newContext({ ...dev, deviceScaleFactor: 2 })).newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(BASE); await p.waitForSelector('.hero');
  // Simulate the iPhone status-bar safe area (Chromium has no notch, so set it the way iOS would)
  await p.evaluate(() => document.documentElement.style.setProperty('--sat', '59px'));
  await p.click('[data-action=settings]'); await p.waitForTimeout(500);
  const box = await p.evaluate(() => { const r = document.querySelector('.sheet').getBoundingClientRect(); return { top: r.top, h: r.height, vh: innerHeight }; });
  assert(box.top >= 59 + 15, `Settings panel starts below the status bar: top=${Math.round(box.top)}px (status bar 59px)`);
  // Scroll the panel to the bottom: title + close stay visible at the top
  await p.evaluate(() => { const s = document.querySelector('.sheet'); s.scrollTop = s.scrollHeight; });
  await p.waitForTimeout(200);
  const head = await p.evaluate(() => { const s = document.querySelector('.sheet').getBoundingClientRect(); const h = document.querySelector('.sheet-head').getBoundingClientRect(); return { sheetTop: s.top, headTop: h.top, headBottom: h.bottom }; });
  assert(head.headTop >= head.sheetTop - 1 && head.headTop <= head.sheetTop + 8, `title + ✕ pinned at the top while scrolled (head ${Math.round(head.headTop)} vs panel ${Math.round(head.sheetTop)})`);
  assert(await p.isVisible('.sheet-head [data-close]'), 'close button still visible after scrolling');
  await p.screenshot({ path: require('path').join(__dirname, 'output', 'e0-settings-scrolled.png') });
  await p.click('.sheet-head [data-close]'); await p.waitForTimeout(200);
  assert(await p.evaluate(() => !document.querySelector('#sheet-root').innerHTML), 'close works from the pinned header');
  // Short panels unaffected (still sit at the bottom)
  await p.click('.item:has-text("Checking")'); await p.waitForTimeout(400);
  const short = await p.evaluate(() => { const r = document.querySelector('.sheet').getBoundingClientRect(); return { bottom: Math.round(r.bottom), vh: innerHeight, top: r.top }; });
  console.log('    measured', JSON.stringify(short)); assert(Math.abs(short.bottom - short.vh) <= 1 && short.top >= 59 + 15, 'other panels still sit at the bottom, below the status bar');
  console.log(errs.length ? 'ERRORS: ' + errs.join('\n') : 'No console errors');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
