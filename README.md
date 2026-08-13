# sample-react-vite

Sample React + Vite app that builds and deploys itself to cPanel on every push to `main`.

## Local development

```bash
npm install
npm run dev
```

`npm run build` outputs to `dist/`. `npm run preview` serves that build locally.

## How deployment works

Pushing to `main` triggers `.github/workflows/deploy.yml`, which:

1. Installs dependencies and runs `npm run build` on a GitHub runner.
2. Uploads `dist/` to cPanel over FTPS.

Nothing is built on the cPanel server, so no Node.js is needed there. You can also
re-run a deploy by hand from the repo's **Actions** tab → *Build and deploy to cPanel*
→ **Run workflow**.

## Required GitHub Secrets

Set these under **Settings → Secrets and variables → Actions → New repository secret**:

| Secret | Value |
| --- | --- |
| `FTP_SERVER` | `server17213-10344.hostycare.online` (hostname only — no scheme, no port) |
| `FTP_USERNAME` | `reactDeploy@olympicday.in` |
| `FTP_PASSWORD` | That FTP account's password |
| `FTP_SERVER_DIR` | `./` |

Create the FTP account in cPanel under **Files → FTP Accounts**. Use a dedicated
account rather than your main cPanel login so the deploy can only ever write to
one folder.

Two things that are easy to get wrong:

- **`FTP_SERVER_DIR` is `./`, not `/public_html/sample/`.** cPanel jails sub-FTP
  accounts to their configured directory, so after login the FTP root *is*
  `public_html/sample`. Giving the full path would nest another copy inside it.
- **Set the Directory field when creating the account, and create the target
  folder first.** Typing the login name auto-fills Directory with that name, which
  puts the account outside `public_html` where nothing is web-served. cPanel cannot
  change an account's directory afterwards — you have to delete and recreate it.

## Changing the deploy path

The app is served from a subfolder, so asset URLs are prefixed with `/sample/` via
`base` in `vite.config.js`, and `public/.htaccess` sets `RewriteBase /sample/`.

If you move the site, all three must change together: `base`, `RewriteBase` (plus the
fallback `RewriteRule` target), and the `FTP_SERVER_DIR` secret. To deploy at the domain
root, set them to `/` and `/public_html/`.
