// Part of the automated test suite. Run all suites with:  npm test
// Calendar tab: Day / Month / Year views, picking a date, adding/editing/deleting one-off and repeating
// events (weekly, monthly, yearly, incl. month ends and Feb 29), bills on their due dates with status,
// nothing else from other tabs ("no clutter"), privacy, the on/off switch, saving, backups and bad data.
const BASE = process.env.BASE_URL || 'http://localhost:8765/';
const { chromium, devices } = require('playwright');
const fs = require('fs');
const OUT = require('path').join(__dirname, 'output');
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('  ✓', m); };

(async () => {
  const b = await chromium.launch();
  // Fixed clock: Wednesday Dec 16 2026, 6 pm
  const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2 });
  await ctx.addInitScript(() => {
    const T = new Date(2026, 11, 16, 18, 0, 0).getTime(), RealDate = Date;
    // eslint-disable-next-line no-global-assign
    Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [T])); } static now() { return T + (performance.now() | 0); } };
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto(BASE); await p.waitForSelector('.hero');

  const agenda = () => p.$$eval('.cal-agenda .item', (e) => e.map((x) => x.innerText.replace(/\s+/g, ' ').replace(' ›', '').trim()));
  const title = async () => (await p.textContent('.cal-title')).trim();
  const cell = (d) => `.cal-cell[data-date="${d}"]`;
  const dots = (d) => p.$eval(cell(d), (e) => [...e.querySelectorAll('.cal-dots i')].map((i) => i.className).join(','));
  const view = (v) => p.click(`.seg[data-group=calView] button[data-value=${v}]`);
  const addEvent = async ({ title: t, date, time, repeat, notes }) => {
    await p.click('.cal-agenda [data-action=cal-add]');
    if (t !== undefined) await p.fill('#ev-form [name=title]', t);
    if (date) await p.fill('#ev-form [name=date]', date);
    if (time) await p.fill('#ev-form [name=time]', time);
    if (repeat) await p.selectOption('#ev-form [name=repeat]', repeat);
    if (notes) await p.fill('#ev-form [name=notes]', notes);
    await p.click('#ev-form button[type=submit]');
  };

  // ---- a bill and some activity on other tabs (must NOT clutter the calendar)
  await p.click('.tab[data-tab=bills]'); await p.click('[data-action=add-bill]');
  await p.fill('#b-name', 'Rent'); await p.fill('#b-amount', '1650'); await p.selectOption('#b-day', '31'); await p.click('#bill-form button[type=submit]');
  await p.click('[data-action=add-bill]'); await p.fill('#b-name', 'Phone'); await p.fill('#b-amount', '45'); await p.selectOption('#b-day', '10'); await p.click('#bill-form button[type=submit]');
  await p.click('.tab[data-tab=networth]'); await p.click('.item:has-text("Checking")'); await p.fill('#f-value', '2500'); await p.click('#item-form button[type=submit]');
  await p.click('.tab[data-tab=trades]'); await p.fill('#qa-form [name=ticker]', 'AAPL'); await p.fill('#qa-form [name=amount]', '120'); await p.press('#qa-form [name=amount]', 'Enter');
  await p.click('.tab[data-tab=workout]'); await p.fill('#wk-add [name=name]', 'Squat'); await p.click('#wk-add button[type=submit]');

  // ---- opens on this month, today selected
  await p.click('.tab[data-tab=calendar]');
  assert((await p.textContent('#title')) === 'Calendar' && (await title()) === 'December 2026', 'Calendar opens on the Month view of this month');
  assert((await p.getAttribute(cell('2026-12-16'), 'aria-pressed')) === 'true' && await p.$eval(cell('2026-12-16'), (e) => e.classList.contains('today')), 'today is marked and selected');
  assert((await p.$$eval('.cal-dow span', (e) => e.map((x) => x.textContent).join())) === 'Mon,Tue,Wed,Thu,Fri,Sat,Sun', 'weeks start on Monday');
  assert(await p.$$eval('.cal-grid .cal-cell', (e) => e.length) === 35 && (await p.$eval('.cal-grid .cal-cell', (e) => e.dataset.date)) === '2026-11-30', 'month grid: 5 weeks from Mon Nov 30');
  assert((await agenda()).length === 0 && (await p.textContent('.cal-agenda')).includes('Nothing scheduled'), 'no clutter: value updates, trades and workouts are not on the calendar');
  assert(await p.isHidden('[data-action=cal-today]'), 'no Today button while already on today');
  assert(!(await p.$('.cal-head [data-action=cal-add]')) && (await p.textContent('.cal-agenda .cal-add-btn')).trim() === 'Add event on Dec 16', 'Month view: Add event sits under the selected day, not at the top');

  // ---- bills on their due day (31st → last day of short months), with status
  await p.click(cell('2026-12-10'));
  assert((await agenda()).join() === 'Phone Bill · Overdue $45.00', 'unpaid bill earlier this month: Overdue: ' + (await agenda()).join());
  await p.click(cell('2026-12-31'));
  assert((await agenda()).join() === 'Rent Bill · Due $1,650.00' && (await dots('2026-12-31')) === 'd-bill', 'bill on its due day, with a bill dot');
  await p.click('.cal-agenda [data-action=cal-bill]');
  assert((await p.inputValue('#b-name')) === 'Rent', 'tapping a bill opens it');
  await p.keyboard.press('Escape');
  await p.click('.tab[data-tab=bills]'); await p.click('.bill:has-text("Phone") .paid-btn'); await p.click('.tab[data-tab=calendar]');
  await p.click(cell('2026-12-10'));
  assert((await agenda()).join() === 'Phone Bill · Paid $45.00', 'ticked off in Bills → Paid on the calendar');

  // ---- add a one-off event (date = selected day) with a time
  await p.click(cell('2026-12-18'));
  await addEvent({ title: '', time: '14:30' });
  assert((await p.textContent('#toast-root')).includes('Give the event a title'), 'title required');
  await p.fill('#ev-form [name=title]', 'Dentist'); await p.click('#ev-form button[type=submit]');
  assert((await agenda()).join() === 'Dentist 2:30 PM' && (await dots('2026-12-18')) === 'd-event', 'event added on the selected day, shows its time and a dot');
  assert(await p.$eval(cell('2026-12-18'), (e) => e.textContent.replace(/\s+/g, ' ').includes('Friday, December 18: 1 event')), 'screen readers hear what is on the day');
  await addEvent({ title: 'Pay day', notes: 'check $3,200 deposit' });
  assert((await agenda()).join(' | ') === 'Pay day All day · check $3,200 deposit | Dentist 2:30 PM', 'all-day events first, then by time: ' + (await agenda()).join(' | '));

  // ---- edit
  await p.click('.cal-agenda .item:has-text("Dentist")');
  await p.fill('#ev-form [name=title]', 'Dentist checkup'); await p.fill('#ev-form [name=time]', '09:05'); await p.click('#ev-form button[type=submit]');
  assert((await agenda()).includes('Dentist checkup 9:05 AM'), 'edited title and time');

  // ---- repeating events
  await addEvent({ title: 'Car insurance', date: '2026-12-31', repeat: 'monthly' });
  assert((await p.getAttribute(cell('2026-12-31'), 'aria-pressed')) === 'true' && (await agenda()).join(' | ') === 'Car insurance All day · Every month | Rent Bill · Due $1,650.00', 'jumps to the event\'s date; event and bill together');
  assert((await dots('2026-12-31')) === 'd-event,d-bill', 'two dots: event and bill');
  await addEvent({ title: 'Gym class', date: '2026-12-02', repeat: 'weekly', time: '18:00' });
  const weekly = await p.$$eval('.cal-cell', (e) => e.filter((x) => x.querySelector('.d-event') && x.dataset.date !== '2026-12-18' && x.dataset.date !== '2026-12-31').map((x) => x.dataset.date).join());
  assert(weekly === '2026-12-02,2026-12-09,2026-12-16,2026-12-23,2026-12-30', 'weekly: every Wednesday from its start date: ' + weekly);
  await p.click(cell('2026-12-31'));
  await p.click('[data-action=cal-nav][data-dir="1"]');
  assert((await title()) === 'January 2027' && (await p.getAttribute(cell('2027-01-31'), 'aria-pressed')) === 'true', 'next month keeps the day (Dec 31 → Jan 31)');
  assert(await p.isVisible('[data-action=cal-today]'), 'Today button appears away from today');
  await p.click('[data-action=cal-nav][data-dir="1"]');
  assert((await title()) === 'February 2027' && (await p.getAttribute(cell('2027-02-28'), 'aria-pressed')) === 'true', 'Jan 31 → Feb 28 (month has no 31st)');
  assert((await agenda()).join(' | ') === 'Car insurance All day · Every month | Rent Bill · Due $1,650.00', 'monthly event and 31st bill land on Feb 28');
  await p.click('[data-action=cal-nav][data-dir="-1"]'); await p.click('[data-action=cal-nav][data-dir="-1"]'); await p.click('[data-action=cal-nav][data-dir="-1"]');
  assert((await title()) === 'November 2026' && (await dots('2026-11-30')) === 'd-bill', 'Nov: 31st bill on the 30th; monthly event not before it started');
  await p.click(cell('2026-11-10'));
  assert((await agenda()).join() === 'Phone Bill $45.00', 'past months show bills without a paid status');
  await addEvent({ title: 'Leap birthday', date: '2028-02-29', repeat: 'yearly' });
  const yearly = await p.evaluate(() => ['2028-02-29', '2029-02-28', '2029-03-01', '2032-02-29', '2027-02-28'].map((d) => eventOn(state.calendarEvents.find((e) => e.title === 'Leap birthday'), d)).join());
  assert(yearly === 'true,true,false,true,false', 'yearly on Feb 29: Feb 28 in other years, never before it starts');
  assert((await title()) === 'February 2028', 'adding an event on another date jumps there');

  // ---- Today, Day view, Year view
  await p.click('[data-action=cal-today]');
  assert((await title()) === 'December 2026' && (await p.getAttribute(cell('2026-12-16'), 'aria-pressed')) === 'true', 'Today jumps back');
  await p.click(cell('2026-12-18')); await view('day');
  assert((await title()) === 'Friday, Dec 18, 2026' && (await agenda()).length === 2, 'Day view shows the selected day');
  assert(!(await p.$('.cal-head [data-action=cal-add]')) && (await p.textContent('.cal-agenda .cal-add-btn')).trim() === 'Add event on Dec 18', 'Day view: Add event sits under the day too');
  await p.click('[data-action=cal-nav][data-dir="1"]');
  assert((await title()) === 'Saturday, Dec 19, 2026', 'Day view arrows move a day');
  await p.screenshot({ path: `${OUT}/k2-day.png` });
  await view('year');
  assert((await title()) === '2026' && await p.$$eval('.cal-mini', (e) => e.length) === 12, 'Year view: 12 months');
  assert(await p.isVisible('.cal-head [data-action=cal-add]'), 'Year view (no day card): Add event stays at the top');
  const dec = await p.$eval('.cal-mini[data-month="2026-12"]', (e) => [e.querySelector('.cal-mini-n').textContent, [...e.querySelectorAll('.cal-mini-grid .has')].map((x) => x.textContent).join()]);
  assert(dec[0] === '7 event days' && dec[1] === '2,9,16,18,23,30,31', 'Year view highlights event days only (not bills): ' + dec.join(' / '));
  assert((await p.textContent('.cal-mini[data-month="2026-10"] .cal-mini-n')) === 'No events', 'months without events say so');
  await p.screenshot({ path: `${OUT}/k3-year.png`, fullPage: true });
  await p.click('[data-action=cal-nav][data-dir="1"]'); await p.click('.cal-mini[data-month="2027-03"]');
  assert((await title()) === 'March 2027' && (await p.getAttribute('.seg[data-group=calView] button[data-value=month]', 'aria-pressed')) === 'true', 'tapping a month opens it in Month view');
  await p.click('[data-action=cal-today]');
  await p.screenshot({ path: `${OUT}/k1-month.png`, fullPage: true });

  // ---- delete (repeating → whole series)
  await p.click(cell('2026-12-31')); await p.click('.cal-agenda .item:has-text("Car insurance")'); await p.click('#ev-del');
  assert((await p.textContent('.dialog')).includes('removes every repeat'), 'deleting a repeating event warns it removes every repeat');
  await p.click('.dialog [data-r="1"]');
  assert((await agenda()).join() === 'Rent Bill · Due $1,650.00', 'event deleted, bill stays');

  // ---- privacy (eye) and the Bills tab switch
  await p.click(cell('2026-12-18')); await p.click('#btn-hide');
  await p.click(cell('2026-12-31'));
  const masked = await p.textContent('.cal-agenda');
  assert(!/\$\s?\d/.test(masked) && masked.includes('Rent'), 'eye hides bill amounts');
  await p.click(cell('2026-12-18'));
  assert(!/\$\s?\d/.test(await p.textContent('.cal-agenda')), 'eye hides dollar figures in event notes');
  await p.click('#btn-hide');
  await p.click('[data-action=settings]'); await p.click('#s-tabs'); await p.click('#tab-order button[data-show=bills]'); await p.keyboard.press('Escape');
  await p.click(cell('2026-12-31'));
  assert((await agenda()).length === 0 && !(await p.textContent('.cal-month')).includes('Bills'), 'Bills tab off → no bills on the calendar or in the legend');
  await p.click('[data-action=settings]'); await p.click('#s-tabs'); await p.click('#tab-order button[data-show=bills]');
  await p.click('#tab-order button[data-show=calendar]');
  assert(await p.isHidden('.tab[data-tab=calendar]'), 'Calendar can be switched off like any tab');
  await p.click('#tab-order button[data-show=calendar]'); await p.keyboard.press('Escape');

  // ---- saved: reopen, view choice, backup round trip
  await p.click('.tab[data-tab=calendar]'); await view('year');
  await p.reload(); await p.waitForSelector('#view .card');
  assert((await p.textContent('#title')) === 'Calendar' && (await title()) === '2026' && await p.evaluate(() => state.calendarEvents.length === 4), 'events and the chosen view are kept after reopening');
  await p.click('[data-action=settings]'); await p.waitForTimeout(200);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#s-export')]);
  const file = `${OUT}/calendar-backup.json`; await dl.saveAs(file);
  assert(JSON.parse(fs.readFileSync(file, 'utf8')).calendarEvents.length === 4, 'backup file includes calendar events');
  await p.evaluate(() => { state.calendarEvents = []; save(); });
  await p.setInputFiles('.sheet input[type=file]', file); await p.waitForTimeout(300);
  assert((await p.textContent('.dialog')).includes('4 calendar events'), 'restore summary counts calendar events');
  await p.click('.dialog [data-r="1"]'); await p.waitForTimeout(300); await p.keyboard.press('Escape');
  assert(await p.evaluate(() => state.calendarEvents.length === 4), 'restored from the backup file');

  // ---- bad / older data
  const n = await p.evaluate(() => normalizeState({
    calendarEvents: [{ title: ' Trip ', date: '2027-05-01', time: '25:00', repeat: 'daily' }, { title: '', date: '2027-05-01' }, { title: 'No date' }, { title: 'x'.repeat(120), date: '2027-05-02', time: '07:45', repeat: 'yearly', notes: 'n' }, 'junk'],
    ui: { calView: 'decade' },
  }));
  assert(n.calendarEvents.length === 2 && n.calendarEvents[0].title === 'Trip' && n.calendarEvents[0].time === '' && n.calendarEvents[0].repeat === 'none' && n.calendarEvents[1].title.length === 80 && n.calendarEvents[1].time === '07:45' && n.ui.calView === 'month', 'bad events cleaned (bad time/repeat reset, long title cut, missing title/date dropped)');
  const old = await p.evaluate(() => { const o = normalizeState({ ui: { tabOrder: ['trades', 'networth', 'strategy', 'goals', 'bills', 'debts', 'workout'], tabsOff: ['trades'] } }); return [o.calendarEvents.length, o.ui.tabOrder.join(), o.ui.tabsOff.join()]; });
  assert(old[0] === 0 && old[1] === 'trades,networth,strategy,goals,bills,debts,workout,calendar' && old[2] === 'trades', 'older data: no events; a rearranged bar keeps its order with Calendar at the end; switched-off tabs untouched');
  assert(await p.evaluate(() => !isEmptyState({ ...normalizeState({}), calendarEvents: [{ id: 'a' }] })), 'a device with only calendar events is not treated as empty (cloud backup safety)');

  // ---- 8 tab labels fit on small and regular phones, also with a wide font (some Android/desktop fonts)
  const overflowing = () => p.$$eval('.tabbar .tab', (e) => e.filter((t) => !t.hidden && t.querySelector('span').getBoundingClientRect().width > t.getBoundingClientRect().width - 1).map((t) => t.dataset.tab));
  for (const wide of [false, true]) {
    if (wide) await p.addStyleTag({ content: '.tabbar .tab { font-family: "DejaVu Sans", Verdana, sans-serif !important; }' });
    for (const width of [375, 390]) {
      await p.setViewportSize({ width, height: 700 }); await p.waitForTimeout(150);
      const over = await overflowing(), fs = await p.$eval('.tabbar .tab', (e) => getComputedStyle(e).fontSize);
      assert(!over.length && parseFloat(fs) >= 8, `all 8 tab labels fit at ${width}px${wide ? ' with a wide font' : ''} (${fs})${over.length ? ': ' + over.join() : ''}`);
    }
  }

  console.log(errs.length ? 'ERRORS: ' + errs.join('\n') : 'No console errors');
  assert(!errs.length, 'no console errors');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
