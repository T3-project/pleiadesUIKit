import { expect, test } from '@playwright/test';
import { tokens } from '@pleiades/design';

const rgb = (color: string) => `rgb(${[1, 3, 5].map(index => Number.parseInt(color.slice(index, index + 2), 16)).join(', ')})`;

test('Modern colors and geometry update independently of the flush layout', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const shell = page.locator('.p-app-shell');
  const panel = page.getByRole('region', { name: 'Navigation', exact: true });
  const separator = page.getByRole('separator', { name: 'Navigation width' });
  await expect(shell).toHaveAttribute('data-layout-preset', 'modern');
  await expect(shell).toHaveCSS('background-color', rgb(tokens.modernColors.light.bg));
  await expect(panel).toHaveCSS('border-radius', `${tokens.geometry.panelRadius}px`);
  await expect(panel).toHaveCSS('border-top-width', '1px');
  await expect(separator).toHaveCSS('width', '6px');
  await expect(page.getByRole('contentinfo')).toHaveCount(0);

  await page.getByRole('slider', { name: 'Panel gap' }).press('End');
  await expect(separator).toHaveCSS('width', '8px');
  const preferred = await separator.getAttribute('aria-valuenow');
  await page.getByRole('combobox', { name: 'Color mode' }).selectOption('dark');
  await expect(shell).toHaveCSS('background-color', rgb(tokens.modernColors.dark.bg));
  const layout = page.getByRole('combobox', { name: 'Layout style' });
  await layout.selectOption('flush');
  await expect(shell).toHaveAttribute('data-layout-preset', 'flush');
  await expect(panel).toHaveCSS('border-radius', '0px');
  await expect(separator).toHaveCSS('width', '1px');
  await expect(separator).toHaveAttribute('aria-valuenow', preferred!);
  const handle = await separator.boundingBox();
  expect(handle).not.toBeNull();
  const x = handle!.x + handle!.width / 2;
  const y = handle!.y + handle!.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 24, y, { steps: 4 });
  await page.mouse.up();
  const resized = String(Number(preferred) + 24);
  await expect(separator).toHaveAttribute('aria-valuenow', resized);
  await layout.selectOption('modern');
  await expect(separator).toHaveCSS('width', '8px');

  // A consumer can override local seam size without changing shared settings.
  await shell.evaluate(element => element.style.setProperty('--p-workspace-gap', '4px'));
  await expect(separator).toHaveCSS('width', '4px');
  await expect(separator).toHaveAttribute('aria-valuenow', resized);
});

test('each full preview uses the workspace and preserves Notes edits across entry and exit', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Gallery' });
  const shell = page.locator('.p-app-shell');
  const workspaces = { Notes: 2, IDE: 3, Canvas: 1, Mail: 3 };
  for (const [workspace, panelCount] of Object.entries(workspaces)) {
    await nav.getByRole('button', { name: workspace, exact: true }).click();
    const view = page.getByRole('main', { name: workspace });
    const compact = await view.boundingBox();
    expect(compact).not.toBeNull();
    if (workspace === 'Notes') {
      await page.getByRole('textbox', { name: 'Document text' }).fill('Preserved draft');
    }
    await page.getByRole('button', { name: 'Full Workspace Preview', exact: true }).click();
    await expect(shell).toHaveAttribute('data-preview', 'full');
    await expect(nav).toBeHidden();
    await expect(page.getByRole('heading', { name: 'Appearance', exact: true })).toBeHidden();
    const expanded = await view.boundingBox();
    expect(expanded!.width).toBeGreaterThan(compact!.width + 250);
    expect(expanded!.height).toBeGreaterThan(800);
    const panels = view.locator('.p-panel:visible');
    await expect(panels).toHaveCount(panelCount);
    await expect(panels.first()).toHaveCSS('border-radius', `${tokens.geometry.panelRadius}px`);

    if (workspace === 'Notes') {
      await expect(page.getByRole('textbox', { name: 'Document text' })).toHaveValue('Preserved draft');
    }
    if (workspace === 'Canvas') {
      await page.getByRole('button', { name: 'Add node' }).click();
      await expect(page.getByRole('img', { name: 'Sequential graph of 5 nodes' })).toBeVisible();
    }

    await page.keyboard.press('Escape');
    await expect(nav).toBeVisible();
    await expect(shell).not.toHaveAttribute('data-preview', 'full');
    if (workspace === 'Notes') {
      await expect(page.getByRole('textbox', { name: 'Document text' })).toHaveValue('Preserved draft');
    }
  }
});

test('Pleiades palette keeps the density switch and reduced motion independent', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Palette', exact: true }).selectOption('pleiades');
  await page.getByRole('combobox', { name: 'Density', exact: true }).selectOption('comfortable');
  const read = (name: string) => page.locator('html').evaluate((el, key) => getComputedStyle(el).getPropertyValue(key).trim(), name);
  await expect.poll(() => read('--p-control-height')).toBe('32px');
  await expect.poll(() => read('--p-panel-toolbar-height')).toBe('48px');
  await expect.poll(() => read('--p-editor-font-size')).toBe('16px');
  await expect.poll(() => read('--p-selection')).toBe(tokens.pleiadesColors.light.selection);
  await page.getByRole('combobox', { name: 'Density', exact: true }).selectOption('compact');
  await expect.poll(() => read('--p-control-height')).toBe('28px');
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
  await expect.poll(() => read('--p-selection')).toBe(tokens.pleiadesColors.dark.selection);
  await expect.poll(() => read('--p-panel-duration')).toBe('0ms');
});
