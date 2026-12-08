import { invoke } from '/api/core.js';
import { getCurrentWindow } from '/api/window.js';
import { getCurrentWebview } from '/api/webview.js';
const win = getCurrentWindow();
const invokeDesktop = (command, args) => invoke('plugin:pleiades-desktop|' + command, args);
async function report(data) {
  await fetch('/report', { method: 'POST', body: JSON.stringify(data) });
}
async function close(requestId, allow) {
  await invokeDesktop('close_response', { requestId, allow });
}
try {
  const start = await invokeDesktop('theme_snapshot');
  if (start.text !== null) throw Error('initial theme must be absent');
  const frame = await invokeDesktop('frame_state');
  if (frame.tiled !== false) throw Error('initial frame must be floating');
  if (!(await win.isResizable())) throw Error('window is not resizable');
  let maxEvent = false;
  await win.listen('pleiades:window-state', () => { maxEvent = true; });
  await win.toggleMaximize();
  await new Promise(resolve => setTimeout(resolve, 500));
  if (!(await win.isMaximized()) || !maxEvent) throw Error('Wayland maximize event missing');
  await win.toggleMaximize();
  await getCurrentWebview().setZoom(1.25);
  if (await invoke('plugin:window|destroy').then(() => true, () => false)) {
    throw Error('destroy was unexpectedly permitted');
  }
  let seen = 0;
  await win.listen('pleiades:close-request', async ({ payload }) => {
    try {
      seen++;
      if (seen === 1) {
        await close(payload.requestId, false);
        await report({ step: 'close-denied', id: payload.requestId });
        await win.close();
      } else {
        await report({ step: 'close-accepted', id: payload.requestId });
        await close(payload.requestId, true);
      }
    } catch (error) {
      await report({ error: String(error) });
    }
  });
  await invokeDesktop('close_ready');
  await win.listen('pleiades:theme', async ({ payload }) => {
    try {
      if (payload.revision <= start.revision) throw Error('stale theme revision');
      if (JSON.parse(payload.text).appearance.mode !== 'dark') throw Error('unexpected theme');
      await report({ step: 'theme-update', revision: payload.revision });
      await win.close();
    } catch (error) {
      await report({ error: String(error) });
    }
  });
  await report({ step: 'ready' });
} catch (error) {
  await report({ error: String(error) });
}
