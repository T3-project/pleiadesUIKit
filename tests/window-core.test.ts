import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { tokens } from '@pleiades/design';

const read = (file: string) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const core = (group: string) => JSON.parse(read('core/window/' + group + '.json'));

test('public Balanced tokens and desktop adapters use the same window metrics', () => {
  const { windowRadius, resizeEdge, resizeCorner, decorationMargin } = core('geometry');
  const { windowControlSize, windowControlIconSize } = core('controls');
  const expected = { windowRadius, windowControlSize, windowControlIconSize, ...core('titlebar') };
  expect(tokens.geometry).toMatchObject(expected);
  expect(JSON.parse(read('packages/design/tokens.json')).geometry).toEqual(tokens.geometry);
  const desktop = read('packages/desktop/src/styles.css');
  expect(desktop).toContain(`--p-resize-edge: calc(${resizeEdge}px /`);
  expect(desktop).toContain(`--p-resize-corner: calc(${resizeCorner}px /`);
  const gtk = read('crates/pleiades-desktop/src/window_chrome.css');
  expect(gtk).toContain(`border-radius: ${windowRadius}px;`);
  expect(gtk).toContain(`margin: ${decorationMargin}px;`);
});
