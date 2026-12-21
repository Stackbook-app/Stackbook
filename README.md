# Stackbook: Net Worth & Trading Tracker (PWA)

A free, private, offline, mobile-first app for tracking your net worth, monthly bills, debts, goals, trading rules, day-trade P&L, workouts and a calendar.
It's free for everyone, with no paid plans, ads or in-app purchases. It's 100% client-side: no server of its own, no tracking. Data lives on your device, with optional encrypted backup to your own GitHub account.

**Live at <https://stackbook.us.com>** (Cloudflare Pages). **Private repo.** The website publishes only the app's files (see *Host it*). The old public address (`…github.io/networth-tracker/`, frozen at v1.9.3 in the public `networth-tracker` repo, now archived) stays up and tells people the app has moved. **Guide to send to friends:** [GUIDE.txt](GUIDE.txt)

**Upkeep notes** (hosting, domain, making changes, the old address): [UPKEEP.md](UPKEEP.md).

## Tabs

| Tab | What it does |
|---|---|
| **Net Worth** | Big auto-summed total (assets − debts), history chart (1M/3M/1Y/All), allocation bar. Editable cards for Cash (checking, savings ×2), Investments, Retirement and Cars, plus any custom category. Each value shows its "last updated" date, which is set to today automatically when you change the value. Values older than 30 days are highlighted. Accounts can carry an optional **interest rate (APY)**; the total shows the estimated interest earned per month. Includes "Mark all updated today". **Reorder** (bottom of each section) moves items up/down within that section.  |
| **Calendar** | Only what's scheduled: your own events and your bills' due dates. **Day / Month / Year** views; tap a date to see what's on it, arrows move a day/month/year, **Today** jumps back. **+ Add event**: title, date, optional time, repeats (never, weekly, monthly, yearly; the 31st or Feb 29 falls on a short month's last day) and notes. Bills show monthly on their due day with amount and paid status (only while the Bills tab is on). Year view highlights event days. It doesn't repeat other tabs' activity (value updates, trades, workouts). |
| **Goals** | Checklists with no dates: **Goals** and **To do** by default, plus any lists you add. Type and tap + to add; tick an item off and it moves to that list's *Achieved* / *Done* section (collapsible) with the date. **Reorder** moves items within a list; the ⋯ menu renames, moves, clears or deletes a list. |
| **Bills** | One line per monthly bill (amount, due day, autopay). Tap the circle to tick a bill off as paid. Shows the monthly and yearly totals, paid vs. left this month, overdue and next-up alerts. Everything resets to unpaid on the 1st. Autopay bills count as paid once their due date passes. |
| **Debts** | Add a debt in one line (name + balance). **Reorder** arranges the list. Tap a line to add an optional interest rate (APR) and minimum payment. Shows total debt, monthly minimums, weighted APR and estimated monthly interest. The total is subtracted from net worth. |
| **Workout** | A daily exercise log. Type the exercise, choose **Sets & reps** (sets, reps, weight) or **Time & distance** (minutes, miles), tap **Add to today**. A name used before fills in last time's numbers. A Mon–Sun strip picks the day (dot = trained, dash = skip day) and the arrows change week; weekly totals show days trained, sets, pounds lifted, minutes and miles. Tap an exercise to edit, move or delete it. An empty day can **Copy** the same weekday from last week or be ticked as a **Skip day**; **Add notes** keeps notes for any day. |
| **Strategy** | Editable sections (risk rules, entries, exits, sizing, daily process…). Simple markdown with **tappable checkboxes** for daily checklists and a "Reset checkboxes" button. Saves as you type. |
| **Trades** | Log a trade in seconds: ticker, Long/Short, Gain/Loss, amount, optional setup. Today, week, month and all-time totals, win rate, a daily P&L bar chart, and the trade list grouped by day (tap a trade to edit or delete it). |

Every money tab has an **eye button** (top right) that hides its dollar amounts as `$ ••••••`, and each tab remembers its own setting. The ⚙︎ menu has **How to use this app**, **How to share & keep data safe** (with a button to send those steps), **What's new** (changelog), **Send a suggestion** (opens an email to stackbook12@gmail.com), **Terms & privacy** (the basic terms in plain words), a theme (Auto to match the phone, Dark or Light), **Customize appearance** (pure black background, 7 accent colors, text size), cents or whole dollars, **Rearrange tabs** (bottom-bar order, default Net Worth > Calendar > Goals > Bills > Debts > Workout > Strategy > Trades, and on/off switches to hide tabs you don't use); **About** (What's new) sits near the top, **Save a backup file** / **Restore from a backup file**, **restore points**, *Advanced:* encrypted GitHub backup, **Share this app**, an optional **PIN lock**, and Erase all data.

## Files

```
index.html            the whole app (HTML + CSS + JS, zero dependencies)       ┐
manifest.webmanifest  install metadata (name, icons, colors)                   │ published
sw.js                 service worker that caches the app for offline use      │ to the website
icons/                home-screen icons (SVG source + PNGs)                    │
_headers              security + caching headers for Cloudflare Pages          ┘
scripts/build-site.js copies only the files above into _site/ (npm run build)
tests/                automated test suites (npm test)
.github/workflows/    runs the tests on every push
UPKEEP.md             hosting, releases, old address · LICENSE · SECURITY.md · GUIDE.txt
```
Everything not marked "published" stays in this private repository.

## 1. Open it

- **Quick look:** double-click `index.html`. The app works, but offline caching and "install" need it served over http(s).
- **Local server:** `npm run build`, then `python3 -m http.server 8080 --directory _site` and open <http://localhost:8080>.

## 2. Host it (Cloudflare Pages, free)

This repository is private, so it's hosted on Cloudflare Pages, which builds from private repos for free.
1. <https://dash.cloudflare.com> → **Workers & Pages → Create → Pages → Connect to Git** → choose **`stackbook`**.
2. **Framework preset:** None · **Build command:** `npm run build` · **Build output directory:** `_site`.
3. Deploy, then add your own domain under **Custom domains**. Every push to `main` redeploys automatically.

The official address is `stackbook.us.com` (`OFFICIAL_HOST` at the top of `index.html`). The Cloudflare test address `stackbook-21q.pages.dev` and `www.stackbook.us.com` forward there, so nobody ends up with their data at a second address.

`npm run build` publishes only the app's files plus `_headers` (Content-Security-Policy, no framing, HTTPS-only, fresh updates). The tests serve the same `_site/` with the same headers, so what's tested is what's deployed. Full launch steps: [LAUNCH-CHECKLIST.md](LAUNCH-CHECKLIST.md).

## 3. Add to your iPhone home screen

1. Open your hosted URL in **Safari**.
2. Tap **Share** (square with an up arrow) → **Add to Home Screen** → **Add**.
3. Launch it from the icon. It opens full-screen and works with no signal.

> **iOS note:** the home-screen app has its **own storage**, separate from Safari's. Enter your data in the installed app.
> To move data between Safari, the installed app or another device, use ⚙︎ → **Save a backup file** and then **Restore from a backup file**.

## 4. Keeping your data safe long-term

The app stores data only on the device. These layers make sure nobody loses it:

| Layer | Protects against | How |
|---|---|---|
| **Backup file** (main option) | Lost, broken or replaced phone; deleting the app | ⚙︎ → *Save a backup file* (or **Back up now** in the Net Worth reminder, shown after 14 days without a backup). On iPhone choose *Save to Files → iCloud Drive*. ⚙︎ → *Restore from a backup file* brings it back on any device. |
| **Restore points** | Mistakes: a wrong edit, an accidental erase, a bad import | Automatic. A copy is saved on the device every day and before any import, erase or restore. ⚙︎ → *Restore points…* |
| **GitHub backup** (Advanced) | Same as a backup file, but automatic | ⚙︎ → *Advanced: automatic backup with GitHub*. Data is **encrypted on the phone** (AES-256, with your passphrase) and saved after every change to a **private Gist in your own GitHub account**, keeping every version. Needs a GitHub token and a passphrase you must not forget, so it's kept out of the way for non-technical users. |

**New or replacement phone:** install the app, then ⚙︎ → *Restore from a backup file* (or set up GitHub backup with the **same passphrase**; the app finds the backup and offers to restore it).

Built-in safety rules:
- Restoring or importing always saves a restore point of your current data first, so you can undo it.
- GitHub backup pauses after an erase, so an empty app never overwrites a good cloud copy. If it starts failing (for example, the token was deleted), a red warning appears on the Net Worth tab.
- The GitHub token and passphrase are stored only on the device and are never in backup files.
- **Keep the app at the same web address.** Browser storage is tied to the URL. If you move hosting, save a backup file first and restore it at the new address.
- "Forgot PIN" wipes this device, including its restore points and GitHub login. Backup files and the GitHub backup itself are untouched.

## 5. Sharing with a friend

Send them your app's link (⚙︎ → *Share this app with a friend*), or send them step-by-step instructions with ⚙︎ → *How to share & keep data safe* → **Send these instructions**. **Only the app is shared, never your data.**
Their copy starts empty and keeps its data on *their* phone. They add it to their home screen the same way and keep their own backup files.
One hosted copy can serve any number of people, and each person's data stays separate.

## 6. Updating after you edit the code

Bump `VERSION` in `sw.js` (e.g. `v2.3.4` → `v2.4.0`) every time you deploy.
Installed copies download the new version in the background and use it on the next launch.

## For developers

**Automated tests:** `npm ci` once, then `npm test`. This runs all suites in `tests/` (440 checks) against a local copy of the app in a phone-sized headless browser, in roughly 2 minutes. `npm test -- goals` runs only the suites whose name contains "goals". The same tests run automatically on GitHub for every push (see the repo's **Actions** tab). When you add a feature, add checks for it to a suite.

- **Releases:** add an entry to `CHANGELOG` (section 10d of `index.html`) with the release date written like `Dec 21, 2026` (a test checks the format), bump `APP_VERSION`, `VERSION` in `sw.js` and `version` in `package.json`. The in-app guides (`GUIDE_HELP`, `GUIDE_SHARE`) live in the same section.

`index.html` is organized into numbered sections (config, utilities, state and storage, calculations, charts, markdown, UI primitives, views, sheets, settings and backup, PIN lock, event wiring, boot).

- **Data shape:** documented at the top of section 3. `normalizeState()` validates and migrates all loaded or imported data. Add migrations there and bump `SCHEMA_VERSION`.
- **Buttons:** any element with `data-action="name"` calls `actions.name(el)` (section 12).
- **Saving:** net-worth changes go through `commit()` (snapshot history → save → re-render). Other changes call `save()` then `render()`.
- **Theme:** CSS variables at the top of `<style>`.
