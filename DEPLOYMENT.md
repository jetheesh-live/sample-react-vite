# Deploying to cPanel

How this site builds on GitHub and deploys itself to cPanel shared hosting on every
push. The build runs on a GitHub runner, so the server needs no Node.js and no build
tooling — it only ever receives finished static files.

```
git push  →  GitHub Actions: npm ci && npm run build  →  FTPS upload  →  public_html/sample
```

Deploys can also be triggered by hand from the repo's **Actions** tab.

---

## Part 1 — The project

### 1. Create the app

```bash
npm create vite@latest sample-react-vite -- --template react
cd sample-react-vite
npm install
```

### 2. Set the base path

The site lives in a subfolder, so asset URLs need the `/sample/` prefix. Without this
the page loads but the CSS and JS 404, giving a blank screen.

```js
// vite.config.js
export default defineConfig({
  base: '/sample/',
  plugins: [react()],
})
```

### 3. Add SPA routing rules

Create `public/.htaccess`. Everything in `public/` is copied into `dist/` untouched, so
it ships with the build. This makes deep links work and stops a stale `index.html` being
served after a deploy.

```apache
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteBase /sample/
  RewriteCond %{REQUEST_FILENAME} !-f
  RewriteCond %{REQUEST_FILENAME} !-d
  RewriteRule . /sample/index.html [L]
</IfModule>

<IfModule mod_headers.c>
  <FilesMatch "index\.html$">
    Header set Cache-Control "no-cache, no-store, must-revalidate"
  </FilesMatch>
</IfModule>
```

### 4. Add the workflow

See `.github/workflows/deploy.yml`. `workflow_dispatch` is what puts the manual **Run
workflow** button in the Actions tab; `concurrency` stops two deploys writing to the
same directory at once.

### 5. Push to GitHub

Create an **empty** repo at <https://github.com/new> — no README, `.gitignore`, or
license, or the first push will conflict.

```bash
git init -b main
git add -A
git commit -m "Initial commit"
git remote add origin git@github.com:USER/REPO.git
git push -u origin main
```

GitHub has not accepted account passwords for git since 2021 — use an SSH key or a
Personal Access Token. An SSH key can push but cannot *create* a repo; that needs the
web UI or a token.

---

## Part 2 — cPanel

Both mistakes below produce a **green, successful workflow** and a site that is nowhere
to be found, which makes them expensive to diagnose.

### 1. Create the target folder first

**File Manager** → `public_html` → new folder `sample`. Do this before creating the FTP
account — the account form can reject a directory that does not exist.

### 2. Create a dedicated FTP account

**Files → FTP Accounts**:

| Field | Value |
| --- | --- |
| Log In | `reactDeploy` |
| Domain | `olympicday.in` |
| Password | use Password Generator, copy it before saving |
| Directory | `public_html/sample` |
| Quota | Unlimited |

> **Trap 1 — the Directory field overwrites itself.** Typing the login name auto-fills
> Directory with that same name, silently giving you `/home/user/reactDeploy` — outside
> `public_html`, where nothing is web-served. Fill in Directory *last* and re-read it
> before clicking Create.
>
> cPanel cannot change an FTP account's directory afterwards. The Actions menu offers
> only Change Password, Change Quota, Delete, and Configure FTP Client. To fix it, delete
> the account and recreate it.

Use a dedicated account, never the main cPanel login — the deploy then has write access
to exactly one folder.

---

## Part 3 — GitHub secrets

**Settings → Secrets and variables → Actions**, on the **Secrets** tab under
**Repository secrets**. Names are case-sensitive.

| Name | Value | Notes |
| --- | --- | --- |
| `FTP_SERVER` | `server17213-10344.hostycare.online` | Hostname only — no `ftp://`, no port, no trailing slash |
| `FTP_USERNAME` | `reactDeploy@olympicday.in` | Full address including the domain |
| `FTP_PASSWORD` | the generated password | No quotes, no trailing space |
| `FTP_SERVER_DIR` | `./` | Two characters |

> **Trap 2 — the server directory is `./`, not the full path.** cPanel jails a sub-FTP
> account to its configured directory, so after login the FTP root *is*
> `public_html/sample`. Setting `/public_html/sample/` would try to create that path
> again *inside* the folder.

> **Trap 3 — three pages accept secrets, one works.** Codespaces secrets sit right beside
> Actions secrets and look identical, but workflows cannot read them. Account-level pages
> also accept values that do nothing for the repo. Confirm the page shows a **Repository
> secrets** heading before typing.

The workflow's first step checks all four secrets and names any that are missing. Without
it, a missing secret surfaces as `Error: Input required and not supplied: server`, which
names only the first one and reads like an internal fault.

---

## Part 4 — Verify

A 200 on `index.html` does not prove the deploy is sound. These four checks cover the
ways it can be subtly broken:

```bash
curl -I https://olympicday.in/sample/                          # the page
curl -I https://olympicday.in/sample/assets/index-XXXX.js      # base path is right
curl -I https://olympicday.in/sample/some/deep/route           # .htaccess works
curl -I https://olympicday.in/                                 # main site not overwritten
```

Compare the asset's byte count against the local build output — matching sizes confirm
you are looking at the build you think you are, not a cached copy.

---

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `Input required and not supplied: server` | Workflow cannot see `FTP_SERVER` | Check it is a *repository* secret and the name matches exactly |
| Workflow green, URL 404s | FTP account jailed outside `public_html` | Check the path in FTP Accounts; delete and recreate if wrong |
| Blank page, 404s for JS/CSS | `base` does not match the deploy folder | Set `base: '/sample/'` and rebuild |
| Homepage works, deep links 404 | `.htaccess` missing or wrong `RewriteBase` | Confirm it is in `public/` so it ships in `dist/` |
| Old version still showing | `index.html` cached | The `Cache-Control` block prevents this; hard-reload once |
| Authentication failure | Username missing the domain part | Use the full `user@domain.tld` form |

---

## Changing the deploy path

Three things encode the location and must move together, or the site half-works in ways
that look like unrelated bugs:

- `base` in `vite.config.js`
- `RewriteBase` and the `RewriteRule` target in `public/.htaccess`
- The FTP account's directory in cPanel — recreate the account, it cannot be edited

To serve from the domain root, set `base` and `RewriteBase` to `/` and point the FTP
account at `public_html`. `FTP_SERVER_DIR` stays `./` either way, since it is always
relative to wherever the account is jailed.

---

## Security notes

- Use a scoped FTP account, never the main cPanel login.
- Credentials belong in GitHub Secrets, never in a committed file. Secrets are
  write-only — GitHub will never show a stored value back to you, only overwrite it.
- Rotate any password pasted into a chat, ticket, or email. Once transmitted in
  plaintext, treat it as compromised.
- `protocol: ftps` encrypts the transfer; plain `ftp` would send the password in the
  clear on every deploy.
