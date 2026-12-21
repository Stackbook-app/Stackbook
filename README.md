# Net Worth & Trading Tracker (PWA)

A private, offline, mobile-first app for tracking your net worth, monthly bills, debts, goals, trading rules and day-trade P&L.
It's 100% client-side: no server of its own, no tracking. Data lives on your device, with optional encrypted backup to your own GitHub account.

**Live app:** https://wesleyplowmanjr-netizen.github.io/networth-tracker/ · **Guide to send to friends:** [GUIDE.txt](GUIDE.txt)

## Tabs

| Tab | What it does |
|---|---|
| **Net Worth** | Big auto-summed total (assets − debts), history chart (1M/3M/1Y/All), allocation bar. Editable cards for Cash (checking, savings ×2), Investments, Retirement and Cars, plus any custom category. Each value shows its "last updated" date, which is set to today automatically when you change the value. Values older than 30 days are highlighted. Includes "Mark all updated today". **Reorder** (bottom of each section) moves items up/down within that section.  |
| **Strategy** | Editable sections (risk rules, entries, exits, sizing, daily process…). Simple markdown with **tappable checkboxes** for daily checklists and a "Reset checkboxes" button. Saves as you type. |
| **Trades** | Log a trade in seconds: ticker, Long/Short, Gain/Loss, amount, optional setup. Today, week, month and all-time totals, win rate, a daily P&L bar chart, and the trade list grouped by day (tap a trade to edit or delete it). |
| **Goals** | Checklists with no dates: **Goals** and **To do** by default, plus any lists you add. Type and tap + to add; tick an item off and it moves to that list's *Achieved* / *Done* section (collapsible) with the date. **Reorder** moves items within a list; the ⋯ menu renames, moves, clears or deletes a list. |
| **Bills** | One line per monthly bill (amount, due day, autopay). Tap the circle to tick a bill off as paid. Shows the monthly and yearly totals, paid vs. left this month, overdue and next-up alerts. Everything resets to unpaid on the 1st. Autopay bills count as paid once their due date passes. |
| **Debts** | Add a debt in one line (name + balance). **Reorder** arranges the list. Tap a line to add an optional APR and minimum payment. Shows total debt, monthly minimums, weighted APR and estimated monthly interest. The total is subtracted from net worth. |

Every tab has an **eye button** (top right) that hides its dollar amounts as `$ ••••••`, and each tab remembers its own setting. The ⚙︎ menu has **How to use this app**, **How to share & keep data safe** (with a button to send those steps), **What's new** (changelog), a dark/light theme, cents or whole dollars, **Rearrange tabs** (bottom-bar order), **automatic encrypted cloud backup**, **restore points**, export/import of a JSON file, **Share this app**, an optional **PIN lock**, and Erase all data.

## Files

```
index.html            the whole app (HTML + CSS + JS, zero dependencies)
manifest.webmanifest  install metadata (name, icons, colors)
sw.js                 service worker that caches the app for offline use
icons/                home-screen icons (SVG source + PNGs)
```

## 1. Open it

- **Quick look:** double-click `index.html`. The app works, but offline caching and "install" need it served over http(s).
- **Local server:** `cd networth-pwa && python3 -m http.server 8080`, then open <http://localhost:8080>.

## 2. Host it free

**GitHub Pages**
1. Create a GitHub repo and upload the contents of this folder (`index.html` at the repo root).
2. Repo **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)` → Save**.
3. About a minute later it's live at `https://<username>.github.io/<repo>/`.

The repo only holds the app code. Your financial data never leaves your phone.

**Cloudflare Pages**
1. <https://dash.cloudflare.com> → **Workers & Pages → Create → Pages → Upload assets**.
2. Drag in this folder (no build command or framework needed). You get `https://<name>.pages.dev`.

**Netlify Drop** also works: drag the folder onto <https://app.netlify.com/drop>.

## 3. Add to your iPhone home screen

1. Open your hosted URL in **Safari**.
2. Tap **Share** (square with an up arrow) → **Add to Home Screen** → **Add**.
3. Launch it from the icon. It opens full-screen and works with no signal.

> **iOS note:** the home-screen app has its **own storage**, separate from Safari's. Enter your data in the installed app.
> To move data between Safari, the installed app or another device, use ⚙︎ → **Export backup** and then **Import backup**.

## 4. Keeping your data safe long-term

The app stores data on your phone. These three layers make sure you don't lose it:

| Layer | Protects against | How |
|---|---|---|
| **Cloud backup** (recommended) | Lost, broken or replaced phone; deleting the app | ⚙︎ → *Set up automatic cloud backup*. Your data is **encrypted on the phone** (AES-256, with your passphrase) and saved to a **private Gist in your own free GitHub account**. It uploads automatically a few seconds after each change, keeps **every version**, and catches up after you've been offline. |
| **Restore points** | Mistakes: a wrong edit, an accidental erase, a bad import | Automatic. A copy is saved on the device every day and before any import, erase or restore. ⚙︎ → *Restore points…* |
| **Export file** | Belt and braces, or moving data without GitHub | ⚙︎ → *Export file* creates a readable JSON file. Save it to Files or iCloud Drive. |

**Set up cloud backup (about 3 minutes, once):**
1. Make a free account at github.com if you don't have one.
2. In the app: ⚙︎ → *Set up automatic cloud backup* → tap **create a token**. GitHub opens with the right setting pre-ticked (**gist** only). Set **Expiration: No expiration**, tap **Generate token**, and copy it.
3. Paste the token, choose an **encryption passphrase**, and tap Connect. **Write the passphrase down.** Without it, nobody can open the backup, including you.

**New or replacement phone:** install the app, then ⚙︎ → *Set up automatic cloud backup* with the same token (or a new one) and the **same passphrase**. The app finds your backup and asks to restore it.
**Go back in time:** ⚙︎ → *Restore…* lists every cloud version. Pick one.

Built-in safety rules:
- Erasing data pauses automatic upload, so an empty app never overwrites a good cloud copy.
- Restoring always saves a restore point of your current data first, so you can undo it.
- If backups start failing (for example, the token was deleted), a red warning appears on the Net Worth tab.
- The token and passphrase are stored only on the device. They are never in exported files.
- **Keep the app at the same web address.** Browser storage is tied to the URL. If you move hosting, restore from cloud on the new address.
- "Forgot PIN" wipes this device, including its restore points and cloud login. Your cloud backup is untouched, so reconnect to restore it.

## 5. Sharing with a friend

Send them your app's link (⚙︎ → *Share this app with a friend*). **Only the app is shared, never your data.**
Their copy starts empty and keeps its data on *their* phone. They add it to their home screen the same way, and set up cloud backup with **their own** GitHub account and passphrase.
One hosted copy can serve any number of people, and each person's data stays separate.

## 6. Updating after you edit the code

Bump `VERSION` in `sw.js` (e.g. `v1.3.0` → `v1.4.0`) every time you deploy.
Installed copies download the new version in the background and use it on the next launch.

## For developers

**Automated tests:** `npm install` once, then `npm test`. This runs all suites in `tests/` (about 170 checks) against a local copy of the app in a phone-sized headless browser, in roughly 2 minutes. `npm test -- goals` runs only the suites whose name contains "goals". The same tests run automatically on GitHub for every push (see the repo's **Actions** tab). When you add a feature, add checks for it to a suite.

- **Releases:** add an entry to `CHANGELOG` (section 10d of `index.html`), bump `APP_VERSION`, and bump `VERSION` in `sw.js`. The in-app guides (`GUIDE_HELP`, `GUIDE_SHARE`) live in the same section.

`index.html` is organized into numbered sections (config, utilities, state and storage, calculations, charts, markdown, UI primitives, views, sheets, settings and backup, PIN lock, event wiring, boot).

- **Data shape:** documented at the top of section 3. `normalizeState()` validates and migrates all loaded or imported data. Add migrations there and bump `SCHEMA_VERSION`.
- **Buttons:** any element with `data-action="name"` calls `actions.name(el)` (section 12).
- **Saving:** net-worth changes go through `commit()` (snapshot history → save → re-render). Other changes call `save()` then `render()`.
- **Theme:** CSS variables at the top of `<style>`.
