import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('buttons, native form controls and the menu expose interactive state', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Syncing' })).toBeDisabled();
  const toggle = page.getByRole('button', { name: 'Pinned', exact: true });
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await toggle.press('Space');
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');

  const autosave = page.getByRole('switch', { name: 'Autosave' });
  await expect(autosave).toBeChecked();
  await autosave.press('Space');
  await expect(autosave).not.toBeChecked();
  await page.getByRole('combobox', { name: 'Export format' }).selectOption('json');

  const trigger = page.getByRole('button', { name: 'Actions', exact: true });
  await trigger.press('ArrowUp');
  await expect(page.getByRole('menuitem', { name: 'Reset progress' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('menuitem', { name: 'Show sample status' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Sample is ready', { exact: true })).toBeVisible();
  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test('modal dialog focus stays inside until dismissed and popup Escape restores focus', async ({ page }) => {
  const trigger = page.getByRole('button', { name: 'Open dialog' });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Review sample' });
  await expect(dialog).toBeVisible();

  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab');
    // Chromium may pass focus through browser chrome before wrapping.
    expect(await dialog.evaluate(element => element.contains(document.activeElement)
      || document.activeElement === document.body)).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();

  const options = page.getByRole('button', { name: 'Options', exact: true });
  await options.click();
  const checkbox = page.getByRole('checkbox', { name: 'Include annotations' });
  await expect(checkbox).toBeFocused();
  await checkbox.press('Escape');
  await expect(checkbox).toBeHidden();
  await expect(options).toBeFocused();
});

test('split resize works with keyboard and pointer at application zoom, persists, and resets', async ({ page }) => {
  const handle = page.getByRole('separator', { name: 'Navigation width' });
  await expect(handle).toHaveAttribute('aria-valuenow', '206');
  await handle.press('ArrowRight');
  await expect(handle).toHaveAttribute('aria-valuenow', '216');
  await page.reload();
  await expect(handle).toHaveAttribute('aria-valuenow', '216');

  await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
  const rect = await handle.boundingBox();
  if (rect === null) throw new Error('Resize separator must be visible.');
  await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
  await page.mouse.down();
  await page.mouse.move(rect.x + rect.width / 2 + 45, rect.y + rect.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect(handle).toHaveAttribute('aria-valuenow', '257');
  await handle.dblclick();
  await expect(handle).toHaveAttribute('aria-valuenow', '206');
});

test('virtualized list exposes logical positions while bounding the live DOM', async ({ page }) => {
  await page.getByRole('button', { name: 'Virtualized list', exact: true }).click();
  const list = page.getByLabel('Workspace records');
  const rows = list.getByRole('listitem');
  await expect(rows.first()).toHaveAttribute('aria-setsize', '50000');
  expect(await rows.count()).toBeLessThan(30);

  await list.evaluate(element => { element.scrollTop = 32 * 42000; });
  await expect(list.getByText('Workspace record 42001')).toBeInViewport();
  expect(await rows.count()).toBeLessThan(30);

  await page.getByRole('searchbox', { name: 'Filter records' }).fill('50000');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toHaveText(/Workspace record 50000/);
  await expect(rows.first()).toHaveAttribute('aria-setsize', '1');
});

test('coarse wheel uses the scroll animation while precise and reduced-motion input stays native', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 570 });
  const scroller = page.locator('.gallery-content');
  const wheel = (deltaY: number) => scroller.evaluate((element, delta) => {
    const event = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: delta });
    element.dispatchEvent(event);
    return event.defaultPrevented;
  }, deltaY);

  expect(await wheel(6)).toBe(false);
  expect(await wheel(120)).toBe(true);
  await expect.poll(() => scroller.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await wheel(120)).toBe(false);
});

test('IDE output collapses and Mail adapts independently to a narrower window', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.getByRole('button', { name: 'IDE', exact: true }).click();
  const output = page.getByRole('separator', { name: 'Output height' });
  await expect(output).toHaveAttribute('aria-orientation', 'horizontal');
  await expect(output).toHaveAttribute('aria-valuenow', '96');
  await output.press('ArrowUp');
  await expect(output).toHaveAttribute('aria-valuenow', '106');
  const toggle = page.getByRole('button', { name: 'Output', exact: true });
  await toggle.click();
  await expect(output).toHaveCount(0);
  await toggle.click();
  await expect(output).toHaveAttribute('aria-valuenow', '106');

  await page.getByRole('button', { name: 'Mail', exact: true }).click();
  await expect(page.getByRole('separator', { name: 'Mailbox width' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Design review' })).toBeVisible();
  await page.getByRole('button', { name: 'Toggle appearance' }).click();
  await page.setViewportSize({ width: 460, height: 690 });
  await expect(page.getByRole('separator', { name: 'Mailbox width' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Design review' })).toBeVisible();
});
