# Stackbook: upkeep notes

Stackbook is live at **https://stackbook.us.com** and people are using it. It's free for everyone: no paid plans, ads or in-app purchases. Questions, problems and suggestions from users go to **stackbook12@gmail.com** (Settings → Send a suggestion opens an email there).

## Where things are
| What | Where | Notes |
|---|---|---|
| The app's code | `stackbook` repo (open source, MIT) | Every merge into `main` goes live on the website within about a minute. |
| Website hosting | Cloudflare Pages, project `stackbook` | Builds `main` with `npm run build`, publishes `_site/` (only the app's files). |
| Domain | `stackbook.us.com` (Cloudflare Registrar) | `www` redirects to it, and so does the old test address `stackbook-21q.pages.dev`. Keep auto-renew and two-factor login on. |
| Old address | `networth-tracker` repo (public, archived) | `…github.io/networth-tracker/` still shows v1.9.3 with a "moved to stackbook.us.com" notice. |
| Contact inbox | stackbook12@gmail.com | Check it now and then. |

## Making a change
1. Ask Claude for the change. Claude updates the code and tests, adds a dated entry to "What's new" (`CHANGELOG` in `index.html`, written like `Dec 21, 2026`) and bumps the version (`APP_VERSION`, `VERSION` in `sw.js`, `version` in `package.json`).
2. The full test suite must pass (`npm ci && npm test`, 400+ checks), here and on GitHub (repo → **Actions**).
3. Merge the pull request. People get the update in the background the next time they open the app; their data and settings stay as they were.

## Terms & privacy
The basic terms and how data is handled are written in plain words in the app: Settings → About → **Terms & privacy** (`TERMS_MD` in `index.html`). Change `TERMS_UPDATED` when the text changes. Anyone with an issue emails stackbook12@gmail.com.

## Things already in place
- Privacy: data stays on each person's phone; no accounts, ads, analytics or tracking. Optional GitHub backup is encrypted on the phone first.
- Security headers (`_headers`): Content-Security-Policy, no framing, HTTPS-only, always-fresh updates, and `no-transform` so Cloudflare can't add its analytics script. Cloudflare Web Analytics is off.
- Accessibility: every tab and panel passes automated WCAG 2.1 AA checks in dark and light.
- `LICENSE` (MIT: anyone may reuse the code; the Stackbook name and logo aren't included) and `SECURITY.md` (security reports to stackbook12@gmail.com).

## The old address
The `networth-tracker` repo is archived (read-only), but its GitHub Pages site keeps working, so anyone still on the old link sees how to move. To take it offline for good, turn off GitHub Pages in that repo (Settings → Pages) or delete the repo, once everyone has moved. To change the old app again, unarchive it first (Settings → Danger Zone).
