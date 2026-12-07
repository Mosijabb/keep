# Audit report — Keep (personal relationship manager PWA)

**Date:** 2026-12-07 · **Verdict:** Keep. It was the healthiest of the audited apps; now fixed and ready to ship (GitHub Pages).

## 1. What was found

| # | Severity | Finding |
|---|---|---|
| 1 | High | "Sensitive" notes had no protection. An `autoLockSeconds` setting existed, but no lock was implemented. |
| 2 | High | The app never asked the browser for persistent storage, so IndexedDB data could be evicted (notably by Safari on iOS when the app isn't installed). |
| 3 | Medium | `setup.js` and `update-phase2.cjs` were leftover generator scripts that overwrite project source files if run. |
| 4 | Medium | `npm run lint` was broken: eslint wasn't installed, and `--ext` isn't valid with flat config. There were no tests. |
| 5 | Medium | Production dependencies had high-severity advisories (react-router). |
| 6 | Low | Found during browser testing: fonts weren't precached, so the app fell back to a system font offline. On short screens the add-person sheet could hide its submit button. |

## 2. What was changed

- **Privacy lock:**
  - Optional 4–12 digit PIN, hashed with PBKDF2-SHA256 (310k iterations, random salt).
  - Lock screen on open; locks again after time in the background (immediately, 1, 5 or 15 minutes); "Lock now" button.
  - 30-second cool-down after 5 wrong attempts. "Forgot PIN" erases local data after typed confirmation.
  - Sensitive notes stay hidden until tapped.
  - The PIN is never written to backups and importing never changes it.
- **Durability:** asks for `navigator.storage.persist()` at startup and shows the result in Settings. A backup reminder appears when data exists and there's been no export for 14 days.
- **Cleanup:** removed the generator scripts and set up ESLint 9 flat config, fixing the issues it reported.
- **Dependencies:** fixed the production advisories, which included upgrading react-router 6 → 7. `npm audit --omit=dev` reports 0.
- **Offline:** fonts are precached; the add-person sheet scrolls.
- **CI:** the deploy workflow runs lint, unit tests and Playwright e2e in Chrome before deploying, and deploys only from `main`.

## 3. Verification

- `npm run lint`: clean.
- `npm test`: **25 passed**, covering:
  - contact-due logic
  - backup round trip in replace and merge modes
  - PIN hash and verify
  - PIN excluded from backups
  - old backups still import
- `npm run build`: OK.
- `npm run test:e2e`: **12 passed** in Chrome, desktop and iPhone-size, covering:
  - navigation and deep links
  - full people / interaction / follow-up flow
  - sensitive notes
  - PIN set, lock, wrong and right PIN, auto-lock with a simulated clock, removal
  - backup export, restore into a fresh profile, rejection of bad files
  - offline load
  - phone layout with no overflow and reachable sheet buttons
  - every test fails on any console error

## 4. Comments and remaining risks

- The lock is a **privacy screen, not encryption**. IndexedDB data and exported backups are unencrypted, and the app says so in Settings. Real encryption would need a key derived from the PIN and a data migration.
- Deep links use hash routing (`/keep/#/settings`), so GitHub Pages reloads don't 404.
- Build and test tools still have dev-only advisories (esbuild dev server, vitest); fixing them needs Vite 6+. Nothing affected ships to users.
- Merging a backup replaces this device's other settings with the backup's, as before; only the PIN is protected.

## 5. To deploy

Push to `main`. The workflow verifies, then deploys to GitHub Pages at `/keep/`.
