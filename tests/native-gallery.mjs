import { mkdir, rename, writeFile, unlink } from 'node:fs/promises';
import { join } from 'node:path';

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function connect(port) {
  const address = `127.0.0.1:${port}`;
  const page = await fetch(`http://${address}`).then(response => response.text());
  const socketPath = page.match(/\/socket\/\d+\/\d+\/WebPage/)?.[0];
  if (!socketPath) throw new Error(`No live WebKit inspector target on ${port}`);
  const socket = new WebSocket(`ws://${address}${socketPath}`);
  let target;
  let id = 0;
  const pending = new Map();
  socket.addEventListener('message', ({ data }) => {
    const outer = JSON.parse(data);
    if (outer.method === 'Target.targetCreated') {
      target = outer.params.targetInfo.targetId;
      return;
    }
    const message = outer.method === 'Target.dispatchMessageFromTarget' ? JSON.parse(outer.params.message) : outer;
    if (message.id == null) return;
    pending.get(message.id)?.(message);
    pending.delete(message.id);
  });

  const call = (method, params) => {
    const key = ++id;
    const raw = JSON.stringify({ id: key, method, params });
    const result = new Promise((resolve, reject) => {
      pending.set(key, resolve);
      setTimeout(() => {
        if (pending.delete(key)) reject(new Error(`Inspector timed out for ${method}`));
      }, 2200).unref();
    });
    if (target) {
      socket.send(JSON.stringify({
        id: ++id, method: 'Target.sendMessageToTarget', params: { targetId: target, message: raw },
      }));
    } else socket.send(raw);
    return result;
  };

  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  await delay(100);

  const evaluate = async expression => {
    const result = await call('Runtime.evaluate', { expression, returnByValue: true });
    if (result.error || result.result?.wasThrown) throw new Error(JSON.stringify(result));
    return result.result.result.value;
  };

  return {
    evaluate,
    async check(expression, expected) {
      const deadline = Date.now() + 2500;
      let actual;
      while (Date.now() < deadline) {
        actual = await evaluate(expression);
        if (actual === expected) return;
        await delay(70);
      }
      throw new Error(`Expected ${expected}, received ${actual}, for ${expression}`);
    },
    close: () => socket.close(),
  };
}

const [config, ...ports] = process.argv.slice(2);
const open = [];
try {
  for (const port of ports) open.push(await connect(port));
  const [gallery, consumer] = open;
  await gallery.check("document.querySelector('.p-window-frame')?.dataset.native", 'true');
  await gallery.check("document.querySelector('.p-app-shell')?.dataset.layoutPreset", 'modern');
  await gallery.check("document.documentElement.dataset.pleiadesPalette", 'modern');
  await gallery.check("location.protocol", 'tauri:');
  const fontCount = "document.querySelector('.font-status[role=status]')?.textContent ?? ''";
  await gallery.evaluate("document.querySelector('.settings-details').open = true; Array.from(document.querySelectorAll('button')).find(button => button.textContent.trim() === 'Refresh system fonts').click()");
  await gallery.check(`/^[1-9][0-9]* installed families$/.test(${fontCount})`, true);
  const listedFonts = "Array.from(document.querySelectorAll('.settings-details datalist:first-of-type option'), option => option.value)";
  await gallery.check(`(() => { const fonts = ${listedFonts}; return fonts.length > 3 && new Set(fonts.map(name => name.toLowerCase())).size === fonts.length; })()`, true);
  await gallery.evaluate("document.querySelector('[aria-label=\"Zoom in\"]').click()");
  await gallery.check("document.querySelector('[aria-label^=\"Reset zoom\"]').textContent.trim()", '110%');
  await gallery.evaluate("document.querySelector('[aria-label^=\"Reset zoom\"]').click()");
  await gallery.check("document.querySelector('[aria-label^=\"Reset zoom\"]').textContent.trim()", '100%');
  await gallery.evaluate("Array.from(document.querySelectorAll('nav button')).find(button => button.textContent.includes('Text & IME')).click()");
  await gallery.check("document.querySelector('nav [aria-current=\"page\"]')?.textContent.trim()", 'Text & IME');
  await gallery.evaluate("Array.from(document.querySelectorAll('nav button')).find(button => button.textContent.trim() === 'IDE').click()");
  await gallery.check("document.querySelector('[aria-label=\"Output height\"]')?.getAttribute('aria-valuenow')", '96');
  if (consumer) {
    await consumer.check("document.querySelector('#draft')?.tagName", 'TEXTAREA');
    await consumer.check("document.querySelector('.p-app-shell')?.dataset.layoutPreset", 'modern');
    await consumer.check("document.documentElement.dataset.pleiadesPalette", 'modern');
  }

  const theme = join(config, 'pleiades');
  const destination = join(theme, 'theme.json');
  const staging = join(theme, 'staging.json');
  const setTheme = async contents => {
    await writeFile(staging, JSON.stringify(contents));
    await rename(staging, destination);
  };
  const radius = "document.documentElement.style.getPropertyValue('--p-control-radius')";
  const status = "document.querySelector('.shared-status [role=status]')?.textContent";
  const gap = "document.documentElement.style.getPropertyValue('--p-workspace-gap')";
  const palette = "document.documentElement.dataset.pleiadesPalette";
  const uiSize = "document.documentElement.style.getPropertyValue('--p-font-size')";
  const editorSize = "document.documentElement.style.getPropertyValue('--p-editor-font-size')";
  const titlebarHeight = "document.querySelector('.p-header-bar').getBoundingClientRect().height";
  const expectAll = (expression, value) => Promise.all(open.map(app => app.check(expression, value)));

  await mkdir(theme, { recursive: true });
  await setTheme({
    schemaVersion: 1, appearance: { mode: 'dark', palette: 'default', workspaceGap: 8, controlRadius: 0 },
    window: { titlebarHeight: 52 },
    typography: { ui: { fontSize: 16, fontFamily: 'Adwaita Sans' }, editor: { fontSize: 22 }, code: { ligatures: true } },
  });
  await gallery.check(status, 'Shared theme loaded');
  await expectAll(radius, '0px');
  await expectAll(gap, '8px');
  await expectAll(palette, 'default');
  await expectAll(uiSize, '16px');
  await expectAll(editorSize, '22px');
  await expectAll(titlebarHeight, 52);
  if (consumer) await consumer.check("getComputedStyle(document.querySelector('#draft')).fontSize", '22px');
  await setTheme({ schemaVersion: 1, appearance: { mode: 'invalid', controlRadius: 12 } });
  await gallery.check(status, 'Keeping last valid theme');
  await setTheme({ schemaVersion: 1, appearance: { mode: 'dark', controlRadius: 4 } });
  await expectAll(radius, '4px');
  await expectAll(palette, 'modern');
  await unlink(destination);
  await gallery.check(status, 'Built-in defaults');
  await expectAll(radius, '6px');
  await expectAll(gap, '6px');
  await expectAll(uiSize, '13px');
  await expectAll(editorSize, '14px');
  await expectAll(titlebarHeight, 37);

  for (const app of open) {
    await app.evaluate("setTimeout(() => document.querySelector('[aria-label=\"Close window\"]').click(), 250); true");
  }
  console.log(`Verified embedded WebKitGTK UI, zoom, IDE panel, shared theme and native close in ${open.length} app(s).`);
} finally {
  for (const app of open) app.close();
}
