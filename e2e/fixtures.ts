import { test as base, expect, type Page } from '@playwright/test';

/**
 * Every test fails if the page logs a console error or throws an uncaught
 * exception, unless the test opts out by pushing a matcher to `allowedErrors`.
 */
export const test = base.extend<{ consoleErrors: string[]; allowedErrors: RegExp[] }>({
  allowedErrors: [[], { option: true }],
  consoleErrors: [
    async ({ page, allowedErrors }, use) => {
      const errors: string[] = [];
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
      });
      page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
      await use(errors);
      const unexpected = errors.filter((e) => !allowedErrors.some((re) => re.test(e)));
      expect(unexpected, 'unexpected console errors').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export async function nav(page: Page, label: 'Today' | 'People' | 'Loops' | 'Settings') {
  await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: label }).click();
}

export async function addPerson(page: Page, name: string, opts: { tags?: string; cadence?: string } = {}) {
  await page.goto('#/people');
  await page.getByRole('button', { name: 'Add person' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Add person' });
  await dialog.getByLabel('Name').fill(name);
  if (opts.tags) await dialog.getByLabel(/Tags/).fill(opts.tags);
  if (opts.cadence) await dialog.getByLabel(/Reach-out rhythm/).fill(opts.cadence);
  await dialog.getByRole('button', { name: 'Add person', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('link', { name: new RegExp(name) })).toBeVisible();
}

export async function openPerson(page: Page, name: string) {
  await page.goto('#/people');
  await page.getByRole('link', { name: new RegExp(name) }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}

export async function setPin(page: Page, pin: string) {
  await page.goto('#/settings');
  await page.getByRole('button', { name: 'Set a PIN' }).click();
  await page.locator('#pin-new').fill(pin);
  await page.locator('#pin-confirm').fill(pin);
  await page.getByRole('button', { name: 'Save PIN' }).click();
  await expect(page.getByText('PIN set. Keep will ask for it when you open the app.')).toBeVisible();
}

export async function unlock(page: Page, pin: string) {
  await expect(page.getByText('Keep is locked')).toBeVisible();
  await page.getByLabel('PIN', { exact: true }).fill(pin);
  await page.getByRole('button', { name: 'Unlock' }).click();
}

/** Simulate the page going to the background and coming back. */
export async function hideAndShow(page: Page, between?: () => Promise<void>) {
  const setVisibility = (state: 'hidden' | 'visible') =>
    page.evaluate((s) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => s });
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => s === 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
    }, state);
  await setVisibility('hidden');
  if (between) await between();
  await setVisibility('visible');
}
