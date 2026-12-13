# Keep — personal relationship memory aid

Keep is a private, local-first Progressive Web App for staying in touch with the people who matter. Everything lives in your browser: there is no account, no server and no tracking.

Live: deployed to GitHub Pages under `/keep/` on every push to `main`.

## Status and next steps

**Status (2026-12-08):** Work in progress on branch `audit-2-fixes`. The first audit pass is committed and pushed to `origin/main`, which deploys to GitHub Pages. The second-pass fixes (AUDIT.md section 6: merge-import, lockout, update-banner and colour fixes) are committed on `audit-2-fixes` and pushed to GitHub, but not merged into `main`. On that branch `npm test` passes 37 tests and `npm run lint` is clean.

**Next steps**, in order:
1. Review `audit-2-fixes` on GitHub (open a pull request into `main`) and merge it. Merging deploys to GitHub Pages (owner).
2. Push `main`. CI runs lint, unit and e2e tests, then deploys. Check that the Actions run passed and the Pages site at `/keep/` loads (owner).
3. Optional: serve Keep from a custom (sub)domain. On `<user>.github.io`, its IndexedDB is shared with every other GitHub Pages site on that origin (owner, DNS).
4. Fix dates being stored as local noon in UTC: a log made at UTC+13 shows a day early at UTC±0. This needs a data migration.
5. Upgrade to Vite 6+ to clear the dev-only advisories (esbuild dev server, vitest).
6. If the lock should protect data at rest, add real encryption with a key derived from the PIN. This needs a data migration too.

Details: [AUDIT.md](AUDIT.md)

## Features

- **Today**: who is due for a hello, follow-ups due today, and recent moments.
- **People**: tags, a contact cadence ("every N days"), snoozing, and search.
- **Quick log**: record a call or coffee in seconds; meaningful contacts reset the cadence.
- **Notes**: facts, preferences, reflections, and *sensitive* notes. Sensitive notes stay hidden until you tap them.
- **Open loops**: things you owe, things they owe, and shared to-dos, with due dates.
- **Privacy lock (optional)**: a 4–12 digit PIN shows a lock screen when Keep opens. Keep locks again after it has been in the background for a time you choose: immediately, or after 1, 5 or 15 minutes.
- **Backup and restore**: export everything to a JSON file and import it in *merge* or *replace* mode.
- **Offline and installable**: a service worker caches the app; add it to your Home Screen.

## Privacy and data durability

- **The lock is a privacy screen, not encryption.** The PIN is hashed with PBKDF2-SHA256 (310,000 iterations, random salt) and checked on the device. Your data itself is stored *unencrypted* in IndexedDB, so anyone with access to the browser profile or its dev tools can read it.
- **Backups are unencrypted JSON.** Store them somewhere you trust.
- **The PIN is device-specific.** It is never written to a backup, and importing a backup never changes it.
- **Forgot your PIN?** The lock screen can erase all Keep data on the device after you type `ERASE`. Restore from a backup afterwards.
- **Browsers can delete site data.** Keep asks for persistent storage at startup, and **Settings → Storage on this device** shows whether the browser granted it. Safari may clear data for sites you haven't visited in 7 days unless Keep is installed to the Home Screen.
- **Backup reminder.** When you have people saved and no backup in the last 14 days, Today shows a reminder.

## Tech stack

React 18, TypeScript, Vite 5, Tailwind CSS, Dexie (IndexedDB), Zod, date-fns, React Router 7 (hash routing), framer-motion, and vite-plugin-pwa (Workbox).

## Development

Prerequisites: Node.js 22 (the version CI uses; `package.json` does not pin one) and npm. The e2e tests also need Google Chrome installed. No environment variables, accounts or API keys are needed.

Full setup from a fresh clone, including services and deploy: [SETUP.md](SETUP.md)

```bash
npm install
npm run dev       # dev server at http://localhost:5173/keep/
npm run lint      # ESLint (flat config), zero warnings allowed
npm test          # Vitest + fake-indexeddb
npm run test:e2e  # Playwright in system Google Chrome (builds and serves dist/ itself)
npm run build     # type-check + production build into dist/
npm run preview   # serve dist/ at http://localhost:4173/keep/
```

Tests live next to the code (`src/**/*.test.ts`). They cover the contact-due rules, backup export/import, schema validation, PIN hashing and the backup reminder.

End-to-end tests (`e2e/`) drive the built app in headless Chrome: navigation and deep links, adding people/interactions/follow-ups, hidden sensitive notes, the PIN lock (wrong PIN, auto-lock on background, removal), backup download and restore on a fresh profile, offline use through the service worker, and a phone-sized layout check. Every test also fails on any console error. They use the installed Google Chrome (`channel: "chrome"`), so no Playwright browser download is needed.

## Deploy

`.github/workflows/deploy.yml` runs lint, unit tests and the e2e suite on every push and pull request; on `main` it then builds and publishes `dist/` to GitHub Pages. Routing uses hash URLs (`/keep/#/settings`), so deep links and reloads work on GitHub Pages without a 404 fallback. The app is served from `/keep/` (see `base` in `vite.config.ts`). Change `base` and `start_url` there if the repository is renamed.
