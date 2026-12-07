import { test, expect, addPerson, openPerson, setPin } from './fixtures';
import type { Page } from '@playwright/test';

async function expectNoHorizontalOverflow(page: Page) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
}

test('phone layout: pages, sheets and lock screen fit the screen', async ({ page }, testInfo) => {
  for (const route of ['#/today', '#/people', '#/loops', '#/settings']) {
    await page.goto(route);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectNoHorizontalOverflow(page);
  }

  await addPerson(page, 'Dorothy Vaughan with a rather long name for layout');
  await openPerson(page, 'Dorothy Vaughan with a rather long name for layout');
  await expectNoHorizontalOverflow(page);

  await page.getByRole('button', { name: 'Log interaction' }).click();
  const log = page.getByRole('dialog', { name: 'A moment worth keeping' });
  // Sheets taller than the screen must scroll so the action stays reachable.
  await log.getByRole('button', { name: 'Save interaction' }).scrollIntoViewIfNeeded();
  await expect(log.getByRole('button', { name: 'Save interaction' })).toBeInViewport();
  await page.screenshot({ path: testInfo.outputPath('quick-log.png') });
  await expectNoHorizontalOverflow(page);
  await log.getByRole('button', { name: 'Close quick log' }).click();

  await page.getByRole('button', { name: 'Add note' }).click();
  const entry = page.getByRole('dialog');
  // Sheets taller than the screen must scroll so the action stays reachable.
  await entry.getByRole('button', { name: 'Save note' }).scrollIntoViewIfNeeded();
  await expect(entry.getByRole('button', { name: 'Save note' })).toBeInViewport();
  await page.screenshot({ path: testInfo.outputPath('note-sheet.png') });
  await expectNoHorizontalOverflow(page);
  await entry.getByRole('button', { name: 'Close' }).click();

  // Short viewport ≈ phone with the on-screen keyboard open.
  await page.setViewportSize({ width: 390, height: 360 });
  await page.goto('#/people');
  await page.getByRole('button', { name: 'Add person' }).first().click();
  const add = page.getByRole('dialog', { name: 'Add person' });
  const submit = add.getByRole('button', { name: 'Add person', exact: true });
  await submit.scrollIntoViewIfNeeded();
  await expect(submit).toBeInViewport({ ratio: 1 });
  await add.getByRole('button', { name: 'Close add person' }).click();
  await page.setViewportSize({ width: 390, height: 664 });

  await setPin(page, '2468');
  await page.reload();
  await expect(page.getByText('Keep is locked')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Unlock' })).toBeInViewport();
  await page.screenshot({ path: testInfo.outputPath('lock-screen.png') });
  await expectNoHorizontalOverflow(page);
});
