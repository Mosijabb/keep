# Setup: Keep

This sets up Keep from a fresh clone: run it locally, run every check, and publish it to GitHub
Pages. Expect about 10 minutes locally and 10 more for the first deploy.

Keep has no backend, no accounts and no API keys. All data stays in the browser's IndexedDB.

## 1. Prerequisites

| Tool or service | Version | Needed for |
| --- | --- | --- |
| Git | any | Required: cloning |
| Node.js and npm | 20 or newer (CI uses 22; `package.json` does not pin one) | Required: everything |
| Google Chrome (stable) | current | Optional: only for `npm run test:e2e`, which runs in the installed Chrome (`channel: "chrome"`), so Playwright downloads no browser |
| GitHub repository with Pages | — | Optional: only to deploy |

## 2. Get the code

```bash
git clone git@github.com:Mosijabb/keep.git
cd keep
git checkout audit-2-fixes   # until audit-2-fixes is merged into main; then stay on main
```

## 3. Install

```bash
npm install          # or `npm ci` for the exact versions in package-lock.json
```

## 4. Configuration

There are no environment variables, `.env` files or secrets.

Two settings in `vite.config.ts` depend on the repository name. Change both if the repository
is renamed or served from a different path:

| Setting | Current value | What it is |
| --- | --- | --- |
| `base` | `/keep/` | The path the app is served from (GitHub Pages project site) |
| `manifest.start_url` | `/keep/` | Where the installed app opens |

`E2E_PORT` (optional, default `4183`) picks the port the e2e suite serves the build on.

## 5. External services

None for local use. GitHub Pages is the only external service, and only for deploying (step 8).

## 6. Run locally

```bash
npm run dev          # http://localhost:5173/keep/
```

The app lives under `/keep/`, so `http://localhost:5173/` alone shows nothing useful. Routes
are hash URLs, for example `http://localhost:5173/keep/#/settings`.

First run:

1. Add a person on **People**, then log a contact with **Quick log**.
2. Optional: set a PIN under **Settings** to try the privacy lock.
3. Export a backup under **Settings** to see the JSON format.

The service worker (offline mode, install, the "new version ready" banner) only runs in a
production build. To try it:

```bash
npm run build
npm run preview      # http://localhost:4173/keep/
```

## 7. Verify

| Command | Passing looks like |
| --- | --- |
| `npm run lint` | No output after the command line; zero warnings are allowed (`--max-warnings 0`) |
| `npm test` | `Test Files  5 passed (5)` and `Tests  37 passed (37)` (on `audit-2-fixes`) |
| `npm run build` | `tsc -b` passes and Vite writes `dist/`, including `sw.js` |
| `npm run test:e2e` | All tests pass in the `desktop` and `mobile` projects (AUDIT.md reports 14). The command builds and serves `dist/` itself |

CI (`.github/workflows/deploy.yml`) runs `npm ci`, lint, unit tests and the e2e suite on pushes
to `main`, on pull requests and on manual runs.

## 8. Deploy to production (GitHub Pages)

1. Push the repository to GitHub as `keep` (the name must match `base` in `vite.config.ts`).
2. GitHub → repository → **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Merge into `main` and push. The workflow runs lint, unit and e2e tests, then the `deploy`
   job builds and publishes `dist/`. Pull requests run the checks without deploying; pushes to
   other branches run nothing.
4. The site is at `https://<user>.github.io/keep/` (for this account,
   `https://mosijabb.github.io/keep/`). The `deploy` job's summary shows the exact URL.

Post-deploy checks:

- The site loads, and a deep link such as `…/keep/#/settings` survives a reload.
- In Chrome DevTools → Application, the service worker is active and the manifest is
  installable.
- Turn on offline in DevTools and reload: the app still opens.
- After a later deploy, an open copy shows the "new version ready" banner instead of reloading
  by itself.

Optional: serve Keep from a custom (sub)domain. On `<user>.github.io`, every GitHub Pages site
of that user shares one origin and so one IndexedDB (see AUDIT.md).

## 9. Troubleshooting

- **Blank page or 404 in dev:** open `http://localhost:5173/keep/`, not the root.
- **No offline mode or install prompt in dev:** expected. The service worker only exists in
  `npm run build` output; use `npm run preview`.
- **`npm run test:e2e` cannot launch the browser:** install Google Chrome. The suite uses the
  system Chrome, not a Playwright download.
- **e2e tests run against an old build:** outside CI, Playwright reuses a server already
  listening on port 4183. Stop it, or set `E2E_PORT` to another port.
- **Data disappeared in Safari:** Safari may clear site data after 7 days without a visit unless
  Keep is installed to the Home Screen. **Settings → Storage on this device** shows whether the
  browser granted persistent storage. Keep backups.
- **Forgot the PIN:** the lock screen can erase all Keep data on the device after you type
  `ERASE`; restore from a backup afterwards. The PIN is never in backups.
