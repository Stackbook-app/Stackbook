// Part of the automated test suite. Run all suites with:  npm test
// Workout tab: log exercises per day (sets/reps/weight or time/distance), week strip and totals,
// autofill from last time, copy last week's day, skip days, day notes, edit/delete, and that the
// data survives reopening, backup files and bad imported data.
const BASE = process.env.BASE_URL || 'http://localhost:8765/';
const { chromium, devices } = require('playwright');
const fs = require('fs');
const OUT = require('path').join(__dirname, 'output');
const assert = (c, m) => { if (!c) throw new Error('ASSERT: ' + m); console.log('  ✓', m); };

(async () => {
  const b = await chromium.launch();
  // Fixed clock: Wednesday Dec 16 2026, so the week is Mon Dec 14 – Sun Dec 20
  const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2 });
  await ctx.addInitScript(() => {
    const T = new Date(2026, 11, 16, 18, 0, 0).getTime(), RealDate = Date;
    // eslint-disable-next-line no-global-assign
    Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [T])); } static now() { return T + (performance.now() | 0); } };
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto(BASE); await p.waitForSelector('.hero');
  await p.click('.tab[data-tab=workout]');
  assert((await p.textContent('#title')) === 'Workout', 'Workout tab opens');
  assert((await p.textContent('.wk-range')).includes('This week') && (await p.textContent('.wk-dates')).trim() === 'Dec 14 – 20', 'week strip shows this week (Mon–Sun): ' + (await p.textContent('.wk-dates')).trim());
  assert((await p.getAttribute('.wk-day[data-date="2026-12-16"]', 'aria-pressed')) === 'true', 'today is selected');
  assert((await p.textContent('.wk-daycard .cat-name')).startsWith('Today · Wednesday'), 'day card says Today · Wednesday');

  const add = async (name, kind, nums) => {
    await p.fill('#wk-add [name=name]', name);
    await p.click(`#wk-add .seg button[data-value=${kind}]`);
    for (const [k, v] of Object.entries(nums)) await p.fill(`#wk-add [name=${k}]`, v);
    await p.click('#wk-add button[type=submit]');
  };
  // ---- log a strength exercise and a cardio one
  await add('Bench press', 'strength', { sets: '3', reps: '10', weight: '135' });
  await add('Run', 'time', { minutes: '30', distance: '3.1' });
  const rows = () => p.$$eval('.wk-daycard .item', (e) => e.map((x) => x.innerText.replace(/\s+/g, ' ').replace(' ›', '').trim()));
  assert((await rows()).join(' | ') === 'Bench press 3 × 10 · 135 lb | Run 30 min · 3.1 mi', 'both exercises listed in order: ' + (await rows()).join(' | '));
  assert((await p.inputValue('#wk-add [name=name]')) === '' && (await p.getAttribute('#wk-add .seg button[data-value=time]', 'aria-pressed')) === 'true', 'form cleared, keeps the last kind');
  assert(await p.isVisible('#wk-add [name=minutes]') && await p.isHidden('#wk-add [name=sets]'), 'Time & distance shows minutes/distance, hides sets/reps');
  const stats = async () => Object.fromEntries(await p.$$eval('.wk-stats div', (e) => e.map((x) => [x.querySelector('span').textContent, x.querySelector('b').textContent])));
  let s = await stats();
  assert(s.Days === '1/7' && s.Exercises === '2' && s.Sets === '3' && s['Lb lifted'] === '4,050' && s.Minutes === '30' && s.Miles === '3.1', 'week totals: ' + JSON.stringify(s));
  assert(await p.$eval('.wk-day[data-date="2026-12-16"]', (e) => e.classList.contains('has') && e.textContent.replace(/\s+/g, ' ').includes('Wed 16 , Wednesday, December 16, today: 2 exercises')), 'today shows a dot (and says 2 exercises to screen readers)');

  // ---- validation
  await p.click('#wk-add .seg button[data-value=strength]');
  await p.fill('#wk-add [name=name]', ''); await p.click('#wk-add button[type=submit]');
  assert((await p.textContent('#toast-root')).includes('Name the exercise'), 'name required');
  await add('Curl', 'strength', { sets: '2.5' });
  assert((await p.textContent('#toast-root')).includes('Sets must be a whole number'), 'sets must be whole: ' + (await p.textContent('#toast-root')));
  await p.fill('#wk-add [name=sets]', ''); await p.fill('#wk-add [name=weight]', 'lots'); await p.click('#wk-add button[type=submit]');
  assert((await p.textContent('#toast-root')).includes('Weight must be a number') && (await rows()).length === 2, 'bad weight rejected, nothing added');
  await p.fill('#wk-add [name=weight]', '25'); await p.fill('#wk-add [name=reps]', '12'); await p.click('#wk-add button[type=submit]');
  assert((await rows())[2] === 'Curl 12 reps · 25 lb', 'sets optional: ' + (await rows())[2]);

  // ---- autofill from last time
  await p.fill('#wk-add [name=name]', 'bench press');
  assert((await p.inputValue('#wk-add [name=sets]')) === '3' && (await p.inputValue('#wk-add [name=reps]')) === '10' && (await p.inputValue('#wk-add [name=weight]')) === '135', 'typing a used name fills last time\'s numbers');
  assert((await p.textContent('.wk-hint')).includes('Filled in from Wed, Dec 16: 3 × 10 · 135 lb'), 'hint says where they came from');
  await p.fill('#wk-add [name=name]', 'Run');
  assert((await p.inputValue('#wk-add [name=sets]')) === '3', 'autofill does not overwrite numbers already filled in');
  await p.fill('#wk-add [name=name]', ''); for (const k of ['sets', 'reps', 'weight']) await p.fill(`#wk-add [name=${k}]`, '');
  await p.fill('#wk-add [name=name]', 'Run');
  assert((await p.getAttribute('#wk-add .seg button[data-value=time]', 'aria-pressed')) === 'true' && (await p.inputValue('#wk-add [name=minutes]')) === '30', 'autofill also switches to Time & distance');
  await p.fill('#wk-add [name=name]', ''); await p.fill('#wk-add [name=minutes]', ''); await p.fill('#wk-add [name=distance]', '');
  assert(await p.$$eval('#dl-exercises option', (e) => e.map((o) => o.value).sort().join()) === 'Bench press,Curl,Run', 'exercise names offered as suggestions');

  // ---- edit, move and delete
  await p.click('.wk-daycard .item:has-text("Curl")');
  await p.fill('#wk-edit [name=name]', 'Bicep curl'); await p.fill('#wk-edit [name=sets]', '3'); await p.fill('#wk-edit [name=notes]', 'slow negatives');
  await p.screenshot({ path: `${OUT}/w2-edit.png` });
  await p.click('#wk-edit button[type=submit]');
  assert((await rows())[2] === 'Bicep curl 3 × 12 · 25 lb · slow negatives', 'edited: ' + (await rows())[2]);
  await p.click('.wk-daycard .item:has-text("Run")'); await p.fill('#wk-edit [name=date]', '2026-12-14'); await p.click('#wk-edit button[type=submit]');
  assert((await rows()).length === 2 && await p.$eval('.wk-day[data-date="2026-12-14"]', (e) => e.classList.contains('has')), 'moved Run to Monday');
  s = await stats(); assert(s.Days === '2/7', 'days trained now 2/7');
  await p.click('.wk-daycard .item:has-text("Bicep curl")'); await p.click('#wk-del'); await p.click('.dialog [data-r="1"]');
  assert((await rows()).join() === 'Bench press 3 × 10 · 135 lb', 'deleted after confirming');

  // ---- day notes (toggle on, save as you type, remove)
  assert(await p.isVisible('[data-action=wk-notes-open]') && !(await p.$('#wk-notes-ta')), 'notes are off until you add them');
  await p.click('[data-action=wk-notes-open]');
  assert(await p.evaluate(() => document.activeElement.id === 'wk-notes-ta'), 'Add notes opens a focused notes box');
  await p.fill('#wk-notes-ta', 'Felt strong. Try 140 next week.'); await p.waitForTimeout(600);
  assert(await p.evaluate(() => JSON.parse(localStorage.getItem('nwt.state.v1')).workoutDays.find((d) => d.date === '2026-12-16').notes) === 'Felt strong. Try 140 next week.', 'notes saved as you type');

  // ---- skip day
  await p.click('.wk-day[data-date="2026-12-15"]');
  assert((await p.textContent('.wk-daycard .cat-name')).trim() === 'Tuesday, Dec 15' && await p.isVisible('[data-action=wk-notes-open]'), 'Tuesday selected; its notes are separate (closed)');
  await p.click('[data-action=wk-skip]');
  assert((await p.getAttribute('[data-action=wk-skip]', 'aria-pressed')) === 'true' && (await p.textContent('.wk-daycard .cat-head')).includes('Skipped') && !(await p.$('#wk-add')), 'skip day: ticked, tagged Skipped, add form hidden');
  assert(await p.$eval('.wk-day[data-date="2026-12-15"]', (e) => e.classList.contains('skip') && e.textContent.includes('skipped')), 'skip shows in the week strip');
  s = await stats(); assert(s.Skipped === '1' && s.Days === '2/7', 'Skipped counted in the week totals');
  await p.click('[data-action=wk-notes-open]'); await p.fill('#wk-notes-ta', 'Work ran late'); await p.waitForTimeout(600);
  await p.screenshot({ path: `${OUT}/w3-skip.png`, fullPage: true });
  await p.click('[data-action=wk-skip]');
  assert((await p.getAttribute('[data-action=wk-skip]', 'aria-pressed')) === 'false' && await p.isVisible('#wk-add'), 'tap again to undo the skip');
  await p.click('[data-action=wk-skip]');
  await p.click('[data-action=wk-notes-remove]'); await p.click('.dialog [data-r="1"]');
  assert(await p.isVisible('[data-action=wk-notes-open]') && await p.evaluate(() => state.workoutDays.find((d) => d.date === '2026-12-15').notes === ''), 'Remove notes clears them (skip kept)');

  // ---- next week: copy the same day, then logging on a skipped day un-skips it
  await p.click('.wk-day[data-date="2026-12-16"]');
  await p.click('[data-action=wk-week][data-dir="1"]');
  assert((await p.textContent('.wk-range')).includes('Next week') && (await p.textContent('.wk-daycard .cat-name')).includes('Wednesday, Dec 23'), 'arrow moves a week; same weekday stays selected');
  assert((await p.textContent('.wk-copy')).includes('Copy Wednesday, Dec 16 (1 exercise)'), 'offers to copy last Wednesday');
  await p.click('.wk-copy');
  assert((await rows()).join() === 'Bench press 3 × 10 · 135 lb', 'copied last Wednesday');
  await p.click('.wk-day[data-date="2026-12-21"]');
  assert((await p.textContent('.wk-copy')).includes('Copy Monday, Dec 14 (1 exercise)'), 'Monday offers Dec 14');
  await p.click('[data-action=wk-skip]'); await p.click('[data-action=wk-skip]'); // skip + undo leaves nothing behind
  assert(await p.evaluate(() => !state.workoutDays.some((d) => d.date === '2026-12-21')), 'undone skip leaves no record');
  await p.click('[data-action=wk-today]');
  assert((await p.textContent('.wk-range')).includes('This week') && (await p.getAttribute('.wk-day[data-date="2026-12-16"]', 'aria-pressed')) === 'true', 'Back to today');
  await p.screenshot({ path: `${OUT}/w1-week.png`, fullPage: true });

  // ---- survives reopening; backup file round trip; empty-state check
  await p.reload(); await p.waitForSelector('#view .card');
  assert((await p.textContent('#title')) === 'Workout' && (await rows()).length === 1 && (await p.inputValue('#wk-notes-ta')) === 'Felt strong. Try 140 next week.', 'exercises and notes kept after reopening');
  await p.click('[data-action=settings]'); await p.waitForTimeout(200);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#s-export')]);
  const file = `${OUT}/workout-backup.json`; await dl.saveAs(file);
  const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert(saved.workouts.length === 3 && saved.workoutDays.some((d) => d.skipped && d.date === '2026-12-15'), 'backup file includes exercises, skip days and notes');
  await p.evaluate(() => { state.workouts = []; state.workoutDays = []; save(); });
  await p.setInputFiles('.sheet input[type=file]', file); await p.waitForTimeout(300);
  assert((await p.textContent('.dialog')).includes('3 logged exercises'), 'restore summary counts logged exercises');
  await p.click('.dialog [data-r="1"]'); await p.waitForTimeout(300); await p.keyboard.press('Escape');
  assert(await p.evaluate(() => state.workouts.length === 3 && state.workoutDays.length === 2), 'restored from the backup file');
  assert(await p.evaluate(() => !isEmptyState({ ...normalizeState({}), workouts: [{ id: 'a' }], workoutDays: [] })), 'a workout-only device is not treated as empty (cloud backup safety)');

  // ---- bad data is cleaned up, older data gets the new sections
  const n = await p.evaluate(() => normalizeState({
    workouts: [
      { name: 'Deadlift', date: '2026-12-01', sets: '5', reps: 3.5, weight: '315.555', minutes: 20 },
      { name: '  ', date: '2026-12-01' }, { name: 'No date' }, { name: 'Swim', date: '2026-12-02', kind: 'time', minutes: -5, distance: '0.5', sets: 3 },
      { name: 'x'.repeat(100), date: '2026-12-03', weight: 99999 }, 'junk', null,
    ],
    workoutDays: [{ date: '2026-12-01', skipped: 1 }, { date: 'bad', skipped: true }, { date: '2026-12-02', notes: '   ' }, { date: '2026-12-04', notes: 'a' }, { date: '2026-12-04', notes: 'b' }],
  }));
  const [dl1, sw, big] = n.workouts;
  assert(n.workouts.length === 3 && dl1.kind === 'strength' && dl1.sets === 5 && dl1.reps === null && dl1.weight === 315.56 && dl1.minutes === null, 'strength entry cleaned: ' + JSON.stringify(dl1));
  assert(sw.kind === 'time' && sw.minutes === null && sw.distance === 0.5 && sw.sets === null, 'time entry cleaned (negative dropped, sets ignored)');
  assert(big.name.length === 60 && big.weight === null, 'long name cut to 60, impossible weight dropped');
  assert(n.workoutDays.map((d) => `${d.date}:${d.skipped}:${d.notes}`).join() === '2026-12-01:true:,2026-12-04:false:b', 'day records: invalid/empty dropped, one per day: ' + JSON.stringify(n.workoutDays));
  const old = await p.evaluate(() => { const o = normalizeState({ categories: [], trades: [] }); return [o.workouts.length, o.workoutDays.length]; });
  assert(old.join() === '0,0', 'older data (before Workout) loads with an empty Workout tab');

  console.log(errs.length ? 'ERRORS: ' + errs.join('\n') : 'No console errors');
  assert(!errs.length, 'no console errors');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
