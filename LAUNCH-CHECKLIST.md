# Going public: Phase 0 checklist (free version)

Status key: ✅ done in the code · 👤 needs you · ⚖️ needs a lawyer

## Where things are
| Repository | Visibility | What it is |
|---|---|---|
| `stackbook` | **Private** | This repo. All current work (v2.0.0+). The new site is published from here. |
| `networth-tracker` | Public | Frozen at v1.9.2. Serves the old link (`…github.io/networth-tracker/`) for people already using it until they move. |

## Done in the app
- ✅ New name: **Stackbook** (internal IDs unchanged so existing data, PINs and backups keep working)
- ✅ Accessibility: every tab and main panel passes automated WCAG 2.1 AA checks in dark and light themes
- ✅ Backups for non-technical users: **Save a backup file** is the main option, with a one-tap reminder; GitHub backup is under *Advanced*
- ✅ "Not financial advice" notes (Strategy tab, Settings → About, How to use)
- ✅ Draft **Terms of Use** and **Privacy Policy** plus a one-time "I'm 18+ and I agree" screen, **switched off** until filled in and reviewed (`LEGAL` in `index.html`, section 10e). A test blocks going live while any `[PLACEHOLDER]` remains.
- ✅ **Publishing step:** `npm run build` puts only the app's files in `_site/`. README, checklists, tests, license and package files are never on the website.
- ✅ **Security headers** (`_headers`): Content-Security-Policy, no framing by other sites, no referrer, camera/mic/location off, HTTPS-only, always-fresh updates
- ✅ Automated tests (244 checks in 12 suites) run against the published site with those headers, on every push (repo → **Actions**)
- ✅ `LICENSE` (all rights reserved) and `SECURITY.md`

## Your steps, in this order

### 1. ✅ Dedicated contact email: `stackbook12@gmail.com`
Filled in for the Privacy Policy and Terms (`LEGAL.email`), `LICENSE` and `SECURITY.md`. 👤 Check it regularly: privacy requests have legal response deadlines.

### 2. 👤 Buy a domain
Check names like `stackbook.app`, `getstackbook.com` or `stackbook.money` at Cloudflare Registrar (at-cost pricing) or any registrar. Turn on auto-renew and two-factor login.
> Each phone's data is tied to the web address, so pick one you'll keep. Moving later means everyone moves their data with a backup file.

### 3. 👤 Host on Cloudflare Pages (free; works with this private repo)
1. Create a free account at dash.cloudflare.com and turn on two-factor login.
2. **Workers & Pages → Create → Pages → Connect to Git.** Sign in with GitHub and give Cloudflare access to the **`stackbook`** repository only.
3. Build settings, exactly:
   - **Framework preset:** None
   - **Build command:** `npm run build`
   - **Build output directory:** `_site`
   - (Cloudflare may install the test tools first because of `package.json`. That's harmless and only slows the build slightly.)
   - **Production branch:** `main`
4. **Save and Deploy.** When it finishes, open the `*.pages.dev` address on your phone and check:
   - the app loads and Settings → About shows the current version (v2.0.0);
   - `…pages.dev/README.md` does **not** show the README (Cloudflare shows the app instead, because only the app's files are published);
   - optional: paste the address into securityheaders.com; it should list the Content-Security-Policy and the other headers from `_headers`.
5. **Custom domains → Set up a custom domain** → enter your domain. If you bought it at Cloudflare, it connects automatically.

From then on, every push to `main` in this repo redeploys the site automatically.

### 4. 👤⚖️ Finish the legal pages
1. Send **"Stackbook: Legal review for public launch and paid plans"** to a New Jersey tech/startup lawyer. Ask for a flat fee covering questions Q1–Q9 first.
2. Tell Claude the operator name, hosting provider ("Cloudflare, Inc."), effective date and the lawyer's changes. Claude fills in `LEGAL` and `LICENSE` and switches the legal pages on.

### 5. 👤 Move people from the old link
1. Tell Claude the new address. Claude adds a **"Stackbook has moved"** notice to the old app (the public `networth-tracker` repo, your approval needed) and updates the share guide and `GUIDE.txt` links.
2. Everyone: in the old app, Settings → **Save a backup file** (Export) → open the new address in Safari → Share → **Add to Home Screen** → Settings → **Restore from a backup file** → delete the old icon.
3. After everyone has moved, archive or delete the public `networth-tracker` repo. The old link then stops working.

## After launch
- Keep the dedicated inbox monitored.
- Each release: add a `CHANGELOG` entry, bump `APP_VERSION` and `sw.js` `VERSION`, and push. Tests must pass (Actions tab).
