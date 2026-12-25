import { expect, test } from '@playwright/test';

test('titlebar presets leave application zoom and editor font independent', async ({ page }) => {
  await page.goto('/');
  const header = page.locator('.p-header-bar');
  await expect(header).toHaveCSS('height', '37px');
  await page.getByRole('combobox', { name: 'Title Bar Height' }).selectOption('52');
  await expect(header).toHaveCSS('height', '52px');
  await page.getByRole('combobox', { name: 'Title Bar Height' }).selectOption('36');
  await expect(header).toHaveCSS('height', '36px');
  await expect(page.getByRole('button', { name: 'Reset zoom (currently 100%)' })).toBeVisible();

  await page.getByText('Typography', { exact: true }).filter({ visible: true }).and(page.locator('summary')).click();
  await page.getByRole('slider', { name: 'UI font size', exact: true }).press('End');
  const editorSize = page.getByRole('slider', { name: 'Editor font size', exact: true });
  await editorSize.press('Home');
  await editorSize.press('ArrowRight');
  await page.getByRole('button', { name: 'Text & IME', exact: true }).click();
  const editor = page.getByRole('textbox', { name: 'Composition area' });
  await editor.fill('Tiếng Việt');
  await expect(editor).toHaveCSS('font-size', '11px');
  await expect(header.getByRole('heading')).toHaveCSS('font-size', '22px');

  await editorSize.press('End');
  await expect(editor).toHaveCSS('font-size', '48px');
  await expect(editor).toHaveText('Tiếng Việt');
  await page.getByRole('button', { name: 'Reset typography', exact: true }).click();
  await expect(editor).toHaveCSS('font-size', '14px');
  await expect(header.getByRole('heading')).toHaveCSS('font-size', '13px');
  await page.getByRole('button', { name: 'Reset interface', exact: true }).click();
  await expect(header).toHaveCSS('height', '37px');
});

test('larger row typography preserves the first visible virtual record', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Virtualized list', exact: true }).click();
  const list = page.getByLabel('Workspace records');
  await list.evaluate(element => { element.scrollTop = 32 * 42000; });
  const record = list.getByText('Workspace record 42001', { exact: true });
  await expect(record).toBeInViewport();

  await page.locator('summary').filter({ hasText: 'Typography' }).click();
  await page.getByRole('slider', { name: 'UI font size', exact: true }).press('End');
  await page.getByRole('slider', { name: 'UI line height', exact: true }).press('End');
  await expect(record).toBeInViewport();
});

test('a range retains its new value before the next typography frame', async ({ page }) => {
  await page.goto('/');
  await page.locator('summary').filter({ hasText: 'Typography' }).click();
  const slider = page.getByRole('slider', { name: 'Editor font size', exact: true });
  const positions = await slider.evaluate((element) => {
    const range = element as HTMLInputElement;
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    // Dispatch both inputs in the same task, before requestAnimationFrame can run.
    const change = (size: number) => {
      setValue.call(range, String(size));
      range.dispatchEvent(new Event('input', { bubbles: true }));
      return range.valueAsNumber;
    };
    return [change(10), change(range.valueAsNumber + 1)];
  });
  expect(positions).toEqual([10, 11]);
  await expect(slider).toHaveValue('11');
});
