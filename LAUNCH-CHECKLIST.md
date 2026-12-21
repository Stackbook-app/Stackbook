# Going public: launch checklist

Stackbook is free and stays free: no paid plans, ads or in-app purchases.

Status key: ✅ done in the code · 👤 needs you · ⚖️ needs a lawyer

## Where things are
| Repository | Visibility | What it is |
|---|---|---|
| `stackbook` | **Private** | This repo. All current work (v2.0.0+), live at **https://stackbook.us.com**. The new site is published from here. |
| `networth-tracker` | Public, **archived** (read-only) | Frozen at v1.9.3, which shows a "moved to stackbook.us.com" notice. Its GitHub Pages site still serves the old link (`…github.io/networth-tracker/`). |

## Done in the app
- ✅ New name: **Stackbook** (internal IDs unchanged so existing data, PINs and backups keep working)
- ✅ Accessibility: every tab and main panel passes automated WCAG 2.1 AA checks in dark and light themes
- ✅ Backups for non-technical users: **Save a backup file** is the main option, with a one-tap reminder; GitHub backup is under *Advanced*
- ✅ "Not financial advice" notes (Strategy tab, Settings → About, How to use)
- ✅ Draft **Terms of Use** and **Privacy Policy** plus a one-time "I'm 18+ and I agree" screen, **switched off** until filled in and reviewed (`LEGAL` in `index.html`, section 10e). A test blocks going live while any `[PLACEHOLDER]` remains.
- ✅ **Publishing step:** `npm run build` puts only the app's files in `_site/`. README, checklists, tests, license and package files are never on the website.
- ✅ **Security headers** (`_headers`): Content-Security-Policy, no framing by other sites, no referrer, camera/mic/location off, HTTPS-only, always-fresh updates, and `no-transform` so Cloudflare can't add its analytics script to the page
- ✅ Automated tests (429 checks in 16 suites) run against the published site with those headers, on every push (repo → **Actions**)
- ✅ `LICENSE` (all rights reserved) and `SECURITY.md`

## Your steps, in this order

### 1. ✅ Dedicated contact email: `stackbook12@gmail.com`
Filled in for the Privacy Policy and Terms (`LEGAL.email`), `LICENSE` and `SECURITY.md`. 👤 Check it regularly: privacy requests have legal response deadlines.

### 2. ✅ Domain: `stackbook.us.com`
Bought at Cloudflare Registrar. 👤 Keep **auto-renew** on, and confirm the registrar's verification email (unconfirmed domains get suspended after about 15 days).
> Each phone's data is tied to the web address, so this is the address to keep. Moving later means everyone moves their data with a backup file.

### 3. Host on Cloudflare Pages
✅ Project `stackbook` deploys `main` (build command `npm run build`, output `_site`) to `stackbook-21q.pages.dev`. Headers, offline mode and the private-files check were verified on the live site.

👤 Connect the domain:
1. **Workers & Pages → stackbook → Custom domains → Set up a custom domain** → `stackbook.us.com` (no `www`) → **Continue → Activate domain**. Wait until it shows **Active**.
2. **www:** in the `stackbook.us.com` domain, **Rules → Redirect Rules → Create rule** → template **"Redirect from WWW to root"**; add the DNS record for `www` if Cloudflare asks.
3. Optional: **Settings → Builds → Branch control** → preview deployments **None**, so only `main` is published.

✅ In the app: `stackbook-21q.pages.dev` and `www.stackbook.us.com` forward to `https://stackbook.us.com` (`OFFICIAL_HOST`, top of `index.html`), so nobody's data ends up at a second address. Preview builds are not forwarded.

From then on, every push to `main` in this repo redeploys the site automatically.

### 4. 👤⚖️ Finish the legal pages
1. Send the legal review document to a New Jersey tech/startup lawyer, and ask for a flat fee to review the Terms of Use and Privacy Policy for a **free** app (no payments, no accounts, data kept on the user's device).
2. Tell Claude the operator name, hosting provider ("Cloudflare, Inc."), effective date and the lawyer's changes. Claude fills in `LEGAL` and `LICENSE` and switches the legal pages on.

### 5. 👤 Move people from the old link
1. New address: **https://stackbook.us.com**. ✅ `GUIDE.txt` points there, and the in-app share link uses whatever address the app is opened at. ✅ The old app (v1.9.3) shows a **"Stackbook has moved"** notice on every tab with these steps.
2. Everyone: in the old app, Settings → **Save a backup file** (Export) → open the new address in Safari → Share → **Add to Home Screen** → Settings → **Restore from a backup file** → delete the old icon.
3. ✅ Archived the public `networth-tracker` repo (Dec 21, 2026). Archiving only makes the repo read-only: **the old link keeps working** and keeps showing the moved notice. To take the old address offline for good, turn off GitHub Pages in that repo (Settings → Pages) or delete the repo, but only once everyone has moved. To change the old app again, unarchive it first (Settings → Danger Zone).

## After launch
- Keep the dedicated inbox monitored.
- Each release: add a `CHANGELOG` entry with its date (e.g. `Dec 21, 2026`), bump `APP_VERSION`, `sw.js` `VERSION` and `package.json` `version`, and push. Tests must pass (Actions tab).
