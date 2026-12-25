import { expect, test } from '@playwright/test';

interface WindowMock {
  calls: { command: string; args: Record<string, unknown> }[];
  setState: (state: { tiled?: boolean; maximized?: boolean; fullscreen?: boolean; decorationLayout?: string | null }) => Promise<void>;
  changeFocus: (focused: boolean) => Promise<void>;
  releaseFocusSnapshot: () => void;
  focusSnapshotPending: boolean;
  releaseSnapshot: () => void;
  requestClose: () => Promise<void>;
  snapshotPending: boolean;
}

declare global {
  interface Window {
    pleiadesWindowMock: WindowMock;
  }
}

// Chromium runs the real JS SDK against a fake Tauri transport. These
// assertions cover the IPC contract, input routing, and delayed responses.
test('window chrome responds to native state and sends scoped window commands', async ({ page }) => {
  await page.addInitScript(() => {
    const listeners = new Map<number, { event: string; handler: number }>();
    const callbacks = new Map<number, (payload: unknown) => unknown>();
    let id = 0;
    let releaseSnapshot!: () => void;
    const snapshot = new Promise<void>(resolve => { releaseSnapshot = resolve; });
    let releaseFocusSnapshot!: () => void;
    const focusSnapshot = new Promise<void>(resolve => { releaseFocusSnapshot = resolve; });
    const state = { focused: true, maximized: false, fullscreen: false, tiled: false, decorationLayout: ':close' as string | null };
    const frameState = () => ({
      tiled: state.tiled, maximized: state.maximized, fullscreen: state.fullscreen,
      decorationLayout: state.decorationLayout,
    });
    const calls: WindowMock['calls'] = [];

    const emit = async (event: string, payload: unknown) => {
      for (const [eventId, listener] of [...listeners]) {
        if (listener.event === event) await callbacks.get(listener.handler)?.({ event, id: eventId, payload });
      }
    };

    let requestId = 0;
    const mock: WindowMock = {
      calls, releaseSnapshot, snapshotPending: false, releaseFocusSnapshot, focusSnapshotPending: false,
      async changeFocus(focused) {
        state.focused = focused;
        await emit(focused ? 'tauri://focus' : 'tauri://blur', null);
      },
      async requestClose() {
        await emit('pleiades:close-request', { requestId: ++requestId });
      },
      async setState(update) {
        Object.assign(state, update);
        await emit('pleiades:window-state', frameState());
      },
    };

    Object.assign(window, {
      isTauri: true,
      pleiadesWindowMock: mock,
      __TAURI_INTERNALS__: {
        metadata: { currentWindow: { label: 'main' }, currentWebview: { label: 'main' } },
        transformCallback(callback: (payload: unknown) => unknown) {
          callbacks.set(++id, callback);
          return id;
        },
        async invoke(command: string, args: Record<string, unknown> = {}) {
          calls.push({ command, args: structuredClone(args) });
          switch (command) {
            case 'plugin:event|listen':
              listeners.set(++id, { event: args.event as string, handler: args.handler as number });
              return id;
            case 'plugin:event|unlisten':
              listeners.delete(args.eventId as number);
              return;
            case 'plugin:window|is_focused': {
              const focused = state.focused;
              mock.focusSnapshotPending = true;
              await focusSnapshot;
              mock.focusSnapshotPending = false;
              return focused;
            }
            case 'plugin:window|is_maximized':
              return state.maximized;
            case 'plugin:window|is_fullscreen':
              return state.fullscreen;
            case 'plugin:window|toggle_maximize':
              await mock.setState({ maximized: !state.maximized });
              return;
            case 'plugin:window|close':
              await mock.requestClose();
              return;
            case 'plugin:pleiades-desktop|theme_snapshot':
              return { revision: 0, text: null };
            case 'plugin:pleiades-desktop|frame_state': {
              const frame = frameState();
              mock.snapshotPending = true;
              await snapshot;
              mock.snapshotPending = false;
              return frame;
            }
            case 'plugin:window|minimize':
            case 'plugin:window|start_dragging':
            case 'plugin:window|start_resize_dragging':
            case 'plugin:webview|set_webview_zoom':
            case 'plugin:pleiades-desktop|close_ready':
            case 'plugin:pleiades-desktop|close_response':
              return;
            default:
              throw new Error(`Unexpected mock command ${command}`);
          }
        },
      },
      __TAURI_EVENT_PLUGIN_INTERNALS__: {
        unregisterListener(_event: string, eventId: number) {
          const listener = listeners.get(eventId);
          if (listener) callbacks.delete(listener.handler);
          listeners.delete(eventId);
        },
      },
    });
  });

  await page.goto('/');
  const frame = page.locator('.p-window-frame');
  const resize = page.locator('.p-window-resize-handle');
  await expect(frame).toHaveAttribute('data-native', 'true');
  await expect(resize).toHaveCount(8);
  await expect.poll(() => page.evaluate(() => window.pleiadesWindowMock.snapshotPending)).toBe(true);
  const controls = page.locator('.p-window-control');
  const titlebar = page.locator('.p-header-bar');
  const close = page.getByRole('button', { name: 'Close window', exact: true });
  const minimize = page.getByRole('button', { name: 'Minimize window', exact: true });
  await expect(controls).toHaveCount(1);
  await expect(close).toHaveCSS('border-radius', '50%');
  await expect(close).toHaveCSS('width', '24px');
  await expect(titlebar).toHaveCSS('height', '37px');

  // The newer system layout wins over the delayed close-only IPC snapshot.
  await page.evaluate(() => window.pleiadesWindowMock.setState({
    tiled: true, decorationLayout: 'close,minimize:appmenu',
  }));
  await expect(frame).toHaveAttribute('data-window-state', 'tiled');
  await expect(resize).toHaveCount(0);
  await page.evaluate(() => window.pleiadesWindowMock.releaseSnapshot());
  await expect.poll(() => page.evaluate(() => window.pleiadesWindowMock.snapshotPending)).toBe(false);
  await expect(frame).toHaveAttribute('data-window-state', 'tiled');
  await expect(titlebar.locator(':scope > .p-window-controls:first-child .p-window-control').first())
    .toHaveAttribute('aria-label', 'Close window');
  await expect(minimize).toBeVisible();

  const leftButtons = titlebar.locator(':scope > .p-window-controls:first-child');
  await expect(leftButtons).toHaveCSS('gap', '16px');
  await expect(leftButtons).toHaveCSS('margin-right', '8px');
  const title = titlebar.getByRole('heading', { name: 'Components', exact: true });
  const icon = close.locator('.p-window-icon');
  const heading = page.getByRole('heading', { name: 'Buttons', exact: true });
  const styleColor = (node: Element) => getComputedStyle(node).color;
  // Wait for the initial theme transition before recording the focused color.
  await titlebar.evaluate(async bar => {
    await Promise.allSettled(bar.getAnimations().map(animation => animation.finished));
  });
  const activeText = await title.evaluate(styleColor);
  const activeIcon = await icon.evaluate(styleColor);
  const contentText = await heading.evaluate(styleColor);
  const initialBounds = await close.boundingBox();

  await expect.poll(() => page.evaluate(() => window.pleiadesWindowMock.focusSnapshotPending)).toBe(true);
  await page.evaluate(() => window.pleiadesWindowMock.changeFocus(false));
  await expect(frame).toHaveAttribute('data-window-focused', 'false');
  await expect(title).not.toHaveCSS('color', activeText);
  await expect(icon).not.toHaveCSS('color', activeIcon);
  await expect(heading).toHaveCSS('color', contentText);
  expect(await close.boundingBox()).toEqual(initialBounds);

  await page.evaluate(() => window.pleiadesWindowMock.releaseFocusSnapshot());
  await expect.poll(() => page.evaluate(() => window.pleiadesWindowMock.focusSnapshotPending)).toBe(false);
  await expect(frame).toHaveAttribute('data-window-focused', 'false');
  await page.evaluate(() => window.pleiadesWindowMock.changeFocus(true));
  await expect(frame).toHaveAttribute('data-window-focused', 'true');
  await expect(title).toHaveCSS('color', activeText);
  await expect(icon).toHaveCSS('color', activeIcon);
  await expect(page.getByRole('button', { name: 'Maximize window', exact: true })).toHaveCount(0);
  await page.getByRole('combobox', { name: 'Window controls' }).selectOption('right');
  await expect(titlebar.locator(':scope > .p-window-controls:last-child .p-window-control')).toHaveCount(2);
  await page.getByRole('combobox', { name: 'Window controls' }).selectOption('system');
  await expect(titlebar.locator(':scope > .p-window-controls:first-child .p-window-control')).toHaveCount(2);
  await page.evaluate(() => window.pleiadesWindowMock.setState({ tiled: false, decorationLayout: 'minimize:maximize,close' }));
  await expect(titlebar.locator(':scope > .p-window-controls:last-child .p-window-control').first())
    .toHaveAttribute('aria-label', 'Maximize window');
  await expect(resize).toHaveCount(8);

  await page.getByRole('button', { name: 'Minimize window', exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.pleiadesWindowMock.calls
    .some(call => call.command === 'plugin:window|minimize'))).toBe(true);
  expect(await page.evaluate(() => window.pleiadesWindowMock.calls
    .some(call => call.command === 'plugin:window|start_dragging'))).toBe(false);
  // When a titlebar hosts a web component the event target is the host,
  // but the original button still owns both clicks inside its shadow tree.
  const buttonPresses = await titlebar.locator('.p-header-main').evaluate(slot => {
    const host = document.createElement('span');
    const button = document.createElement('button');
    host.attachShadow({ mode: 'open' }).append(button);
    slot.append(host);
    const allowed = [1, 2].map(detail => button.dispatchEvent(new MouseEvent('mousedown', {
      bubbles: true, cancelable: true, composed: true, button: 0, detail,
    })));
    host.remove();
    return allowed;
  });
  expect(buttonPresses).toEqual([true, true]);
  expect(await page.evaluate(() => window.pleiadesWindowMock.calls.some(call =>
    call.command === 'plugin:window|start_dragging' || call.command === 'plugin:window|toggle_maximize'))).toBe(false);
  // A focusable app container outside the titlebar must not block dragging.
  await frame.evaluate(node => node.setAttribute('tabindex', '-1'));
  await page.locator('.p-header-main').dispatchEvent('mousedown', { button: 0, detail: 1 });
  await frame.evaluate(node => node.removeAttribute('tabindex'));
  await page.locator('.p-window-resize-handle[data-direction="SouthEast"]')
    .dispatchEvent('mousedown', { button: 0, detail: 1 });
  expect(await page.evaluate(() => window.pleiadesWindowMock.calls
    .find(call => call.command === 'plugin:window|start_dragging')?.args)).toEqual({ label: 'main' });
  expect(await page.evaluate(() => window.pleiadesWindowMock.calls
    .find(call => call.command === 'plugin:window|start_resize_dragging')?.args)).toEqual({ label: 'main', value: 'SouthEast' });

  await page.locator('.p-header-main').dispatchEvent('mousedown', { button: 0, detail: 2 });
  await expect(frame).toHaveAttribute('data-window-state', 'maximized');
  await expect(frame).toHaveCSS('border-radius', '0px');
  await page.getByRole('button', { name: 'Restore window', exact: true }).click();
  await expect(frame).toHaveAttribute('data-window-state', 'floating');

  await page.evaluate(() => window.pleiadesWindowMock.setState({ fullscreen: true }));
  await expect(frame).toHaveAttribute('data-window-state', 'fullscreen');
  await expect(resize).toHaveCount(0);

  await page.getByRole('button', { name: 'Close window', exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.pleiadesWindowMock.calls
    .find(call => call.command === 'plugin:pleiades-desktop|close_response')?.args)).toEqual({ requestId: 1, allow: true });
  await page.getByRole('button', { name: 'Text & IME', exact: true }).click();
  const editable = page.getByRole('textbox', { name: 'Composition area', exact: true });
  await editable.focus();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.imeSetComposition', { text: 'chào', selectionStart: 4, selectionEnd: 4 });
  await expect(page.getByText('Composing', { exact: true })).toBeVisible();
  await page.evaluate(() => window.pleiadesWindowMock.requestClose());
  await expect.poll(() => page.evaluate(() => window.pleiadesWindowMock.calls
    .find(call => call.command === 'plugin:pleiades-desktop|close_response' && call.args.requestId === 2)?.args))
    .toEqual({ requestId: 2, allow: false });
  await cdp.send('Input.insertText', { text: 'chào' });
  await expect(page.getByText('Committed', { exact: true })).toBeVisible();
  await page.evaluate(() => window.pleiadesWindowMock.requestClose());
  await expect.poll(() => page.evaluate(() => window.pleiadesWindowMock.calls
    .find(call => call.command === 'plugin:pleiades-desktop|close_response' && call.args.requestId === 3)?.args))
    .toEqual({ requestId: 3, allow: true });
  await cdp.detach();

  const calls = await page.evaluate(() => window.pleiadesWindowMock.calls);
  const listen = calls.findIndex(call => call.command === 'plugin:event|listen' && call.args.event === 'pleiades:close-request');
  const ready = calls.findIndex(call => call.command === 'plugin:pleiades-desktop|close_ready');
  expect(listen).toBeGreaterThanOrEqual(0);
  expect(ready).toBeGreaterThan(listen);
  expect(calls.some(call => call.command === 'plugin:window|destroy')).toBe(false);
  expect(calls.some(call => call.command === 'plugin:window|is_maximized' || call.command === 'plugin:window|is_fullscreen')).toBe(false);
});
