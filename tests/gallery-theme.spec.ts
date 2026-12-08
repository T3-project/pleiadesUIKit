import { expect, test } from '@playwright/test';

test('Gallery responds to OS theme, app overrides, reset and narrow layouts', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-pleiades-theme', 'dark');
  await page.getByLabel('Color mode').selectOption('light');
  await expect(root).toHaveAttribute('data-pleiades-theme', 'light');
  await page.getByLabel('Density').selectOption('compact');
  await expect(root).toHaveAttribute('data-pleiades-density', 'compact');
  const slider = page.getByRole('slider', { name: /Control radius/ });
  await slider.focus();
  await slider.press('Home');
  await expect(page.getByRole('button', { name: 'Apply changes' })).toHaveCSS('border-radius', '0px');
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(root).toHaveAttribute('data-pleiades-theme', 'dark');
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await expect(root).toHaveAttribute('data-pleiades-theme', 'light');
  await expect(root).toHaveAttribute('data-pleiades-motion', 'off');

  await page.setViewportSize({ width: 720, height: 480 });
  await page.getByRole('button', { name: 'Toggle appearance' }).click();
  await expect(page.getByRole('heading', { name: 'Appearance' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Canvas', exact: true }).click();
  await page.getByRole('button', { name: 'Add node' }).click();
  await expect(page.getByRole('img', { name: 'Sequential graph of 5 nodes' })).toBeVisible();
  await page.getByRole('button', { name: 'Mail', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Mail', exact: true })).toBeVisible();
});
