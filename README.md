# Stackbook

A free, private app for your money, bills, goals and workouts. It runs in the browser, installs to your phone's home screen like a normal app, and works offline. There are no accounts, ads or tracking: everything you enter stays on your device.

**Use it: <https://stackbook.us.com>** · Open source under the [MIT license](LICENSE)

![Stackbook: net worth, calendar, bills, workouts and goals](docs/screenshot.png)

## Install it on your phone

- **iPhone:** open <https://stackbook.us.com> in **Safari** → tap **Share** → **Add to Home Screen** → **Add**.
- **Android:** open it in **Chrome** → tap the **⋮** menu → **Install app** (or *Add to Home screen*).

Then open it from the new icon. On iPhone the home-screen app keeps its own data, separate from Safari, so enter your data there. [GUIDE.txt](GUIDE.txt) is a plain-text guide you can send to friends.

## What's in it

| Tab | What it does |
|---|---|
| **Net Worth** | Your total (assets − debts), a history chart (1M/3M/1Y/All) and an allocation bar. Editable accounts for Cash, Investments, Retirement and Cars, plus your own categories. Each value shows when it was last updated; values older than 30 days are highlighted. Optional **interest rate (APY)** per account, with the estimated interest earned per month. **Reorder** moves lines within a section. |
| **Calendar** | Only what's scheduled: your own events and your bills' due dates. **Day / Month / Year** views; tap a date to see what's on it. **Add event**: title, date, optional time, repeats (weekly, monthly, yearly) and notes. Bills show on their due day with amount and paid status. |
| **Goals** | Checklists with no dates: **Goals** and **To do**, plus any lists you add. Tick an item off and it moves to *Achieved* / *Done* with the date. Reorder, rename, move or clear lists. |
| **Bills** | One line per monthly bill (amount, due day, autopay). Tick bills off as you pay; see monthly and yearly totals, paid vs. left, overdue and next-up alerts. Resets on the 1st; autopay bills count as paid once their due date passes. |
| **Debts** | One line per debt (name + balance), with an optional interest rate (APR) and minimum payment. Shows total debt, monthly minimums, average APR and estimated monthly interest. Subtracted from net worth. |
| **Workout** | A daily exercise log: **Sets & reps** (sets, reps, weight) or **Time & distance** (minutes, miles). A Mon–Sun strip with weekly totals; names you've used fill in last time's numbers. Copy a day from last week, mark a **skip day**, and add notes to any day. |
| **Strategy** | Your trading rules in editable sections, with tappable checkboxes for daily checklists. Saves as you type. |
| **Trades** | Log a day trade in seconds (ticker, long/short, gain/loss, amount, setup). Today, week, month and all-time totals, win rate and a daily P&L chart. |

**Easy to use:** an **eye button** on every money tab hides your numbers with one tap. **Settings → Rearrange tabs** moves tabs and switches off the ones you don't use. **Settings → Customize appearance** has Auto/Dark/Light, a pure black background, 7 accent colors and bigger text. Every screen passes automated WCAG 2.1 AA accessibility checks. Settings also has **How to use this app**, **What's new**, **Send a suggestion**, **Terms & privacy**, restore points, an optional **PIN lock** and Erase all data.

## Your data

Everything is saved in your browser's storage on your device. Nothing you enter is sent anywhere, and there is no Stackbook server or account. Ways to keep it safe:

| Layer | Protects against | How |
|---|---|---|
| **Backup file** (main option) | Lost, broken or replaced phone | Settings → *Save a backup file* (a reminder appears after 14 days without one). On iPhone choose *Save to Files → iCloud Drive*. Settings → *Restore from a backup file* brings it back on any device. |
| **Restore points** | Mistakes: a wrong edit, an accidental erase, a bad import | Automatic: a copy is saved on the device every day and before any import, erase or restore. Settings → *Restore points…* |
| **GitHub backup** (Advanced) | Same as a backup file, but automatic | Encrypted on the phone (AES-256-GCM with your passphrase) and saved to a private Gist in **your own** GitHub account after every change. The token and passphrase never leave the device. |

Restoring always saves a restore point first. "Forgot PIN" wipes only that device. Browser storage is tied to the web address, so moving to a different address means saving a backup file and restoring it there.

## Run or reuse it

The app is plain static files with no dependencies: `index.html` (the whole app: HTML, CSS and JavaScript), `manifest.webmanifest`, `sw.js` (offline support), `icons/` and `_headers` (security headers).

- **Try it locally:** `npm run build`, then `python3 -m http.server 8080 --directory _site` and open <http://localhost:8080>. (Opening `index.html` directly also works, without offline mode.)
- **Host your own copy:** any static host works. On Cloudflare Pages (free): **Workers & Pages → Create → Pages → Connect to Git**, framework preset **None**, build command `npm run build`, output directory `_site`. `npm run build` publishes only the app's files, never the tests or docs.
- **Make it yours:** the MIT license covers the code, not the Stackbook name or logo, so please give your copy its own name and icons. Also change, at the top of `index.html`, `APP_NAME`, `OFFICIAL_HOST` and `FORWARD_HOSTS` (which other addresses forward to your main one), and in section 10e `CONTACT_EMAIL` and the terms text (`TERMS_MD`). Update the name in `manifest.webmanifest`.

## Development

- **Tests:** `npm ci` once, then `npm test`. All suites in `tests/` (441 checks) run against the built site, with the same headers as production, in a phone-sized headless browser (about 2 minutes). `npm test -- goals` runs only suites whose name contains "goals". GitHub Actions runs them on every push and pull request.
- **Code layout:** `index.html` is organized into numbered sections: config, utilities, state and storage, calculations, charts, markdown, UI primitives, views, sheets, settings and backup, PIN lock, event wiring, boot.
- **Data:** the shape is documented at the top of section 3. `normalizeState()` validates and migrates everything loaded or imported (including backup files from older versions); add migrations there.
- **Buttons:** any element with `data-action="name"` calls `actions.name(el)` (section 12).
- **Releases:** add a dated entry to `CHANGELOG` (section 10d, written like `Dec 21, 2026`), and bump `APP_VERSION`, `VERSION` in `sw.js` and `version` in `package.json`. Installed copies pick up the new version in the background on their next launch.

Project notes for the official site (hosting, domain, the old address): [UPKEEP.md](UPKEEP.md). Security reports: [SECURITY.md](SECURITY.md).

## Feedback

Ideas and bug reports: in the app, **Settings → Send a suggestion**, or email **stackbook12@gmail.com**.
