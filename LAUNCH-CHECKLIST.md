# Going public: Phase 0 checklist (free version)

Status key: ✅ done in the code · 👤 needs you · ⚖️ needs a lawyer

## Done in the app (v2.0.0)
- ✅ New name: **Stackbook** (internal IDs unchanged so existing data, PINs and backups keep working)
- ✅ Accessibility: every tab and main panel passes automated WCAG 2.1 AA checks in dark and light themes (`tests/accessibility.test.js`)
- ✅ Backups for non-technical users: **Save a backup file** is the main option, with a one-tap reminder after 14 days; GitHub backup moved under *Advanced*
- ✅ "Not financial advice" notes (Strategy tab, Settings → About, How to use)
- ✅ Draft **Terms of Use** and **Privacy Policy**, plus a one-time "I'm 18+ and I agree" screen. These stay **switched off** until the details below are filled in (see `LEGAL` in `index.html`, section 10e). A test blocks going live while any `[PLACEHOLDER]` remains.
- ✅ Automated tests (215 checks in 11 suites) run on every push in the **Actions** tab
- ✅ `LICENSE` (all rights reserved) and `SECURITY.md`

## Your steps, in this order

### 1. 👤 Create a dedicated contact email
For example `stackbook.help@…` (Gmail or Proton). It goes on the Terms, Privacy Policy and `SECURITY.md`. Check it regularly: privacy requests have legal response deadlines.

### 2. 👤 Buy a domain
Check availability for names like `stackbook.app`, `getstackbook.com` or `stackbook.money` at Cloudflare Registrar (at-cost pricing) or any registrar. Turn on auto-renew and two-factor login.
> Do this before inviting the public. Each phone's data is tied to the web address, so changing it later means everyone must move their data with a backup file.

### 3. 👤 Host on Cloudflare Pages (free, works with a private repo)
1. Create a free account at dash.cloudflare.com (turn on two-factor login).
2. **Workers & Pages → Create → Pages → Connect to Git**, sign in with GitHub, pick `networth-tracker`.
3. Build settings: **Framework preset: None**, **Build command: (leave empty)**, **Build output directory: `/`**. Deploy.
4. Open the new `*.pages.dev` address on your phone and check the app loads.
5. **Custom domains → Set up a custom domain** → enter your domain. If the domain is at Cloudflare, it connects automatically.

### 4. 👤 Make the repository private (only after step 3 works)
GitHub → repository → **Settings → General → Danger Zone → Change visibility → Private**. The GitHub Pages address (`…github.io/networth-tracker`) then stops working, which is why Cloudflare must be ready first. Tests keep running on private repos (2,000 free minutes/month; each run uses about 4).

### 5. 👤 Move your own data (and your buddy's)
1. In the app at the **old** address: Settings → **Save a backup file**. The installed app keeps working offline from its cache, even after the old address goes away.
2. Open the **new** address in Safari → Share → **Add to Home Screen**.
3. In the new app: Settings → **Restore from a backup file**.
4. Delete the old home-screen icon once everything is there.

### 6. 👤⚖️ Finish the legal pages
1. Fill in `LEGAL` in `index.html` (section 10e): operator name, contact email, hosting provider, effective date. Also replace `[OPERATOR NAME]` / `[CONTACT EMAIL]` in `LICENSE` and `SECURITY.md`. (Or tell Claude the details and it will do it.)
2. Have a lawyer review the Terms and Privacy Policy. See **Legal review for Phases 1 and 2**, which also covers Phase 0.
3. Set `ready: true`. Everyone sees the acceptance screen once.

### 7. 👤 Update the links
Tell Claude the new address so the share guide, `GUIDE.txt` and the README point to it.

## After launch
- Keep the dedicated inbox monitored.
- Each release: add a `CHANGELOG` entry, bump `APP_VERSION` and `sw.js` `VERSION`, and push. The Actions tab must stay green.
