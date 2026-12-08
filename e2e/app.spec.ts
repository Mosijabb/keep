import { readFile } from 'node:fs/promises';
import { test, expect, nav, addPerson, openPerson, setPin, unlock, hideAndShow } from './fixtures';

test.describe('navigation', () => {
  test('first load redirects to Today and every tab renders', async ({ page }) => {
    await page.goto('');
    await expect(page).toHaveURL(/#\/today$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Keep showing up.' })).toBeVisible();

    await nav(page, 'People');
    await expect(page.getByRole('heading', { level: 1, name: 'People' })).toBeVisible();
    await nav(page, 'Loops');
    await expect(page.getByRole('heading', { level: 1, name: 'Follow-ups' })).toBeVisible();
    await nav(page, 'Settings');
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
    await nav(page, 'Today');
    await expect(page.getByRole('heading', { level: 1, name: 'Keep showing up.' })).toBeVisible();
  });

  test('deep links load directly (GitHub Pages serves only /keep/)', async ({ page }) => {
    await page.goto('#/settings');
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
    await page.goto('#/loops');
    await expect(page.getByRole('heading', { level: 1, name: 'Follow-ups' })).toBeVisible();
    await page.goto('#/people/does-not-exist');
    await expect(page.getByText('Person not found')).toBeVisible();
  });
});

test.describe('people, interactions and follow-ups', () => {
  test('add a person, log an interaction, add a follow-up', async ({ page }) => {
    await addPerson(page, 'Ada Lovelace', { tags: 'friends, math', cadence: '30' });

    await page.getByRole('button', { name: 'Log an interaction with Ada Lovelace' }).click();
    const log = page.getByRole('dialog', { name: 'A moment worth keeping' });
    await log.getByLabel('Interaction notes').fill('Talked about the analytical engine');
    await log.getByRole('button', { name: 'Save interaction' }).click();
    await expect(log).toBeHidden();

    await openPerson(page, 'Ada Lovelace');
    await expect(page.getByText('In touch').first()).toBeVisible();
    await expect(page.getByRole('region', { name: 'Interaction history' }).getByText('Talked about the analytical engine')).toBeVisible();

    await page.getByRole('button', { name: 'Add follow-up' }).click();
    const entry = page.getByRole('dialog');
    await entry.locator('#person-entry-text').fill('Send her the Babbage paper');
    await entry.getByRole('button', { name: 'Add follow-up' }).click();
    await expect(entry).toBeHidden();
    await expect(page.getByRole('region', { name: 'Follow up' }).getByText('Send her the Babbage paper')).toBeVisible();

    await nav(page, 'Loops');
    await expect(page.getByText('Send her the Babbage paper')).toBeVisible();

    await nav(page, 'Today');
    await expect(page.getByRole('region', { name: 'Recent moments' }).getByText(/analytical engine/)).toBeVisible();

    await nav(page, 'People');
    await expect(page.getByText('1 person kept close')).toBeVisible();
    await page.getByRole('button', { name: 'math' }).click();
    await expect(page.getByRole('link', { name: /Ada Lovelace/ })).toBeVisible();
  });

  test('sensitive notes stay hidden until tapped', async ({ page }) => {
    await addPerson(page, 'Grace Hopper');
    await openPerson(page, 'Grace Hopper');
    await page.getByRole('button', { name: 'Add note' }).click();
    const entry = page.getByRole('dialog');
    await entry.locator('#person-entry-text').fill('Recovering from surgery');
    await entry.locator('#person-entry-note-type').selectOption('sensitive');
    await entry.getByRole('button', { name: 'Save note' }).click();
    await expect(entry).toBeHidden();

    const hidden = page.getByRole('button', { name: 'Sensitive note hidden. Tap to reveal.' });
    await expect(hidden).toBeVisible();
    await expect(page.getByText('Recovering from surgery')).toBeHidden();
    await hidden.click();
    await expect(page.getByText('Recovering from surgery')).toBeVisible();
    await page.getByRole('button', { name: 'Hide' }).click();
    await expect(page.getByText('Recovering from surgery')).toBeHidden();
  });
});

test.describe('privacy lock', () => {
  test('set PIN keeps the session open, reload locks, wrong PIN is rejected', async ({ page }) => {
    await setPin(page, '2468');
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();

    await page.reload();
    await expect(page.getByText('Keep is locked')).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Primary navigation' })).toHaveCount(0);

    await page.getByLabel('PIN').fill('1111');
    await page.getByRole('button', { name: 'Unlock' }).click();
    await expect(page.getByText('Incorrect PIN.')).toBeVisible();

    await page.getByLabel('PIN').fill('2468');
    await page.getByRole('button', { name: 'Unlock' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
  });

  test('auto-lock immediately when hidden', async ({ page }) => {
    await setPin(page, '1357');
    await page.locator('#auto-lock').selectOption({ label: 'Immediately' });
    await hideAndShow(page);
    await unlock(page, '1357');
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
  });

  test('auto-lock after 1 minute in the background, not before', async ({ page }) => {
    await page.clock.install();
    await setPin(page, '1357');
    await page.locator('#auto-lock').selectOption({ label: 'After 1 minute' });

    await hideAndShow(page, () => page.clock.fastForward('00:30'));
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();

    await hideAndShow(page, () => page.clock.fastForward('01:05'));
    await unlock(page, '1357');
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
  });

  test('wrong-PIN lockout survives a reload', async ({ page }) => {
    await setPin(page, '2468');
    await page.reload();
    for (let attempt = 0; attempt < 5; attempt++) {
      await page.getByLabel('PIN').fill('1111');
      await page.getByRole('button', { name: 'Unlock' }).click();
      await expect(page.getByLabel('PIN')).toHaveValue('');
    }
    await expect(page.getByText('Incorrect PIN. Wait 30 seconds before trying again.')).toBeVisible();

    await page.reload();
    await expect(page.getByText(/Too many attempts\. Try again in \d+ seconds\./)).toBeVisible();
    await page.getByLabel('PIN').fill('2468');
    await page.getByRole('button', { name: 'Unlock' }).click();
    await expect(page.getByText('Keep is locked')).toBeVisible();
  });

  test('locking keeps a half-written note', async ({ page }) => {
    await addPerson(page, 'Lin');
    await setPin(page, '1357');
    await page.locator('#auto-lock').selectOption({ label: 'Immediately' });
    await nav(page, 'Today');
    await page.getByRole('button', { name: 'Log a moment' }).click();
    await page.locator('#quick-log-text').fill('Talked about the move to Lisbon');

    await hideAndShow(page);
    await expect(page.locator('#quick-log-text')).toBeHidden();
    await unlock(page, '1357');
    await expect(page.locator('#quick-log-text')).toHaveValue('Talked about the move to Lisbon');
  });

  test('lock now and remove PIN', async ({ page }) => {
    await setPin(page, '9753');
    await page.getByRole('button', { name: 'Lock now' }).click();
    await unlock(page, '9753');

    await page.goto('#/settings');
    await page.getByRole('button', { name: 'Remove PIN' }).click();
    await page.locator('#pin-current').fill('0000');
    await page.locator('form').getByRole('button', { name: 'Remove PIN' }).click();
    await expect(page.getByText('Current PIN is incorrect.')).toBeVisible();
    await page.locator('#pin-current').fill('9753');
    await page.locator('form').getByRole('button', { name: 'Remove PIN' }).click();
    await expect(page.getByText('PIN removed. Keep no longer locks.')).toBeVisible();

    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
    await expect(page.getByText('Keep is locked')).toHaveCount(0);
  });
});

test.describe('backups', () => {
  test('reminder, export without PIN, restore on a fresh device', async ({ page, browser }, testInfo) => {
    await page.goto('');
    await expect(page.getByRole('complementary', { name: 'Backup reminder' })).toHaveCount(0);

    await addPerson(page, 'Katherine Johnson', { tags: 'nasa' });
    await nav(page, 'Today');
    await expect(page.getByRole('complementary', { name: 'Backup reminder' })).toBeVisible();

    await setPin(page, '8642');
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download backup' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^keep-backup-\d{4}-\d{2}-\d{2}\.json$/);
    const backupPath = testInfo.outputPath('backup.json');
    await download.saveAs(backupPath);
    const backup = JSON.parse(await readFile(backupPath, 'utf8'));
    expect(backup.people.map((p: { name: string }) => p.name)).toEqual(['Katherine Johnson']);
    expect(backup.settings.pinHash).toBeUndefined();
    expect(backup.settings.pinSalt).toBeUndefined();
    await expect(page.getByText(/Last backup:/)).toBeVisible();

    await nav(page, 'Today');
    await expect(page.getByRole('complementary', { name: 'Backup reminder' })).toHaveCount(0);

    // A brand-new browser profile = a new device.
    const fresh = await browser.newContext({ baseURL: testInfo.project.use.baseURL });
    const other = await fresh.newPage();
    const errors: string[] = [];
    other.on('pageerror', (e) => errors.push(e.message));
    await other.goto('#/settings');
    await other.getByRole('button', { name: 'Replace all' }).click();
    other.once('dialog', (d) => d.accept());
    await other.locator('input[type=file]').setInputFiles(backupPath);
    await expect(other.getByText('This device was restored from the backup.')).toBeVisible();
    await other.goto('#/people');
    await expect(other.getByRole('link', { name: /Katherine Johnson/ })).toBeVisible();
    await other.reload();
    await expect(other.getByText('Keep is locked')).toHaveCount(0);
    expect(errors).toEqual([]);
    await fresh.close();
  });

  test('importing a non-backup file shows an error', async ({ page }, testInfo) => {
    const bad = testInfo.outputPath('bad.json');
    await (await import('node:fs/promises')).writeFile(bad, '{"hello":"world"}');
    await page.goto('#/settings');
    await page.locator('input[type=file]').setInputFiles(bad);
    await expect(page.getByText('This file is not a valid Keep backup.')).toBeVisible();
  });
});

test.describe('offline', () => {
  test('service worker serves the app offline after the first visit', async ({ page, context }) => {
    await page.goto('');
    await expect(page.getByRole('heading', { level: 1, name: 'Keep showing up.' })).toBeVisible();
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    // Reload once so the page is controlled by the service worker.
    await page.reload();
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);

    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Keep showing up.' })).toBeVisible();
    await page.goto('#/settings');
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
    await context.setOffline(false);
  });
});
