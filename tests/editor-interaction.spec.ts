import { expect, test, type Page } from '@playwright/test';

const editor = (page: Page) => page.getByRole('textbox', { name: 'Composition area', exact: true });
const caret = (page: Page) => page.locator('.p-smooth-caret');

async function expectCaretAtSelection(page: Page) {
  await expect.poll(() => caret(page).evaluate(element => {
    const selection = document.getSelection();
    if (!selection?.isCollapsed || !selection.rangeCount || getComputedStyle(element).visibility !== 'visible') {
      return Infinity;
    }
    const native = selection.getRangeAt(0).getBoundingClientRect();
    const overlay = element.getBoundingClientRect();
    return Math.max(Math.abs(overlay.left - native.left), Math.abs(overlay.top - native.top));
  })).toBeLessThan(2.5);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Text & IME', exact: true }).click();
});

test('Chromium Vietnamese preedit follows the selection, commits once, and leaves range selection native', async ({ page }) => {
  await editor(page).fill('Xin ');
  await page.keyboard.press('End');
  await expectCaretAtSelection(page);
  const cdp = await page.context().newCDPSession(page);

  for (const text of ['c', 'cha', 'chao', 'chào']) {
    await cdp.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length });
    await expect(editor(page)).toHaveText(`Xin ${text}`);
  }
  await expect(page.getByText('Composing', { exact: true })).toBeVisible();
  await expect(caret(page)).toHaveAttribute('data-animate', 'true');
  await expectCaretAtSelection(page);

  // Some input methods select a preedit clause. The browser keeps that range.
  await cdp.send('Input.imeSetComposition', { text: 'chào', selectionStart: 2, selectionEnd: 3 });
  await expect(caret(page)).toBeHidden();
  expect(await page.evaluate(() => document.getSelection()?.toString())).toBe('à');
  await cdp.send('Input.imeSetComposition', { text: 'chào', selectionStart: 4, selectionEnd: 4 });
  await expectCaretAtSelection(page);
  await cdp.send('Input.insertText', { text: 'chào' });
  await expect(editor(page)).toHaveText('Xin chào');
  await expect(page.getByText('Committed', { exact: true })).toBeVisible();

  await cdp.send('Input.imeSetComposition', { text: ' rồi', selectionStart: 4, selectionEnd: 4 });
  await expectCaretAtSelection(page);
  await page.getByRole('button', { name: 'Zoom in', exact: true }).focus();
  await expect(caret(page)).toBeHidden();
  await expect(editor(page)).not.toHaveClass(/p-smooth-caret-active/);
  await expect(editor(page)).toHaveText('Xin chào rồi');
  await cdp.detach();
});

test('browser zoom preserves caret alignment, ignores an IME shortcut and persists the applied level', async ({ page }) => {
  await editor(page).fill('Ghi chú tiếng Việt');
  await page.keyboard.press('End');
  await expectCaretAtSelection(page);

  const prevented = await editor(page).evaluate(element => {
    const event = new KeyboardEvent('keydown', {
      bubbles: true, cancelable: true, ctrlKey: true, key: '=', code: 'Equal', isComposing: true,
    });
    element.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(prevented).toBe(false);
  await expect(page.getByRole('button', { name: 'Reset zoom (currently 100%)' })).toBeVisible();

  await page.keyboard.press('Control+Equal');
  await page.keyboard.press('Control+Equal');
  await expect(page.getByRole('button', { name: 'Reset zoom (currently 125%)' })).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await expectCaretAtSelection(page);
  await expect(editor(page)).toHaveText('Ghi chú tiếng Việt');

  await page.reload();
  await expect(page.getByRole('button', { name: 'Reset zoom (currently 125%)' })).toBeVisible();
  await page.keyboard.press('Control+Digit0');
  await expect(page.getByRole('button', { name: 'Reset zoom (currently 100%)' })).toBeVisible();
});

test('reduced motion keeps the native caret and ordinary input', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await editor(page).fill('Tiếng Việt');
  await page.keyboard.press('End');
  await page.keyboard.insertText(' ổn định');
  await expect(editor(page)).toHaveText('Tiếng Việt ổn định');
  await expect(caret(page)).toBeHidden();
  await expect(editor(page)).not.toHaveClass(/p-smooth-caret-active/);
});


test('typography remeasures the caret without replacing live composition', async ({ page }) => {
  await editor(page).fill('Xin ');
  await page.keyboard.press('End');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.imeSetComposition', { text: 'chào', selectionStart: 4, selectionEnd: 4 });
  await expectCaretAtSelection(page);
  await editor(page).evaluate(element => {
    const target = element.ownerDocument.documentElement;
    target.style.setProperty('--p-editor-font-size', '23px');
    target.style.setProperty('--p-editor-font-family', 'serif');
    target.style.setProperty('--p-editor-line-height', '1.8');
    window.dispatchEvent(new Event('pleiades:typography'));
  });
  await expect(editor(page)).toBeFocused();
  await expect(editor(page)).toHaveCSS('font-size', '23px');
  await expect(page.getByText('Composing', { exact: true })).toBeVisible();
  await expectCaretAtSelection(page);
  await cdp.send('Input.insertText', { text: 'chào' });
  await expect(editor(page)).toHaveText('Xin chào');
  await cdp.detach();
});
