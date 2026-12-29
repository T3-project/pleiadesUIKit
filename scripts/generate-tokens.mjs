import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const read = file => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
const balanced = read('../packages/design/balanced.json');
const windowSchema = read('../core/schemas/window.schema.json');
const core = Object.fromEntries(windowSchema.required.map(key => [key, read(`../core/window/${key}.json`)]));
const schema = read('../packages/design/tokens.schema.json');

function validate(value, rule, path) {
  if (typeof value === "number" && rule.maximum !== undefined && value > rule.maximum) throw new Error(`Above maximum at ${path}`);
  const fail = () => { throw new Error(`Invalid design token ${path}`); };
  if (rule.$ref) {
    const name = rule.$ref.replace(/^#\/\$defs\//, '');
    if (!Object.hasOwn(schema.$defs, name)) fail();
    return validate(value, schema.$defs[name], path);
  }
  if ('const' in rule && value !== rule.const) fail();
  if (rule.type === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) fail();
    for (const key of rule.required) if (!(key in value)) fail();
    for (const [key, child] of Object.entries(value)) {
      if (!Object.hasOwn(rule.properties, key)) fail();
      validate(child, rule.properties[key], `${path}.${key}`);
    }
  }
  if (rule.type === 'array') {
    if (!Array.isArray(value) || value.length < rule.minItems || value.length > rule.maxItems || (rule.uniqueItems && new Set(value).size !== value.length)) fail();
    value.forEach((child, index) => validate(child, rule.items, `${path}[${index}]`));
  }
  if (rule.type === 'integer' && (!Number.isInteger(value) || value < rule.minimum)) fail();
  if (rule.type === 'number' && (!Number.isFinite(value) || value < rule.minimum)) fail();
  if (rule.type === 'string' && (typeof value !== 'string' || (rule.pattern && !new RegExp(rule.pattern).test(value)))) fail();
}
validate(core, windowSchema, 'window');
const { geometry, titlebar, controls, shadow } = core;
if (geometry.resizeEdge > geometry.resizeCorner || controls.windowControlIconSize > controls.windowControlSize ||
    controls.windowControlSize > titlebar.headerHeight) throw new Error('Inconsistent window metrics');

// Preserve the public design package format and property order.
const shared = {
  windowRadius: geometry.windowRadius, borderWidth: geometry.borderWidth, ...titlebar,
  windowControlSize: controls.windowControlSize, windowControlIconSize: controls.windowControlIconSize,
};
const data = { $schema: './tokens.schema.json', ...balanced, geometry: {} };
const order = ['windowRadius', 'controlRadius', 'panelRadius', 'borderWidth', 'headerHeight',
  'titlebarPadding', 'titlebarGap', 'windowControlSize', 'windowControlIconSize',
  'workspaceGap', 'workspaceInset', 'panelPadding', 'panelToolbarHeight'];
for (const key of Object.keys(balanced.geometry)) {
  if (Object.hasOwn(shared, key)) throw new Error(`Window metric belongs in Core: ${key}`);
}
const all = { ...balanced.geometry, ...shared };
for (const key of new Set([...order, ...Object.keys(all)])) data.geometry[key] = all[key];
validate(data, schema, 'tokens');
for (const [mode, colors] of Object.entries(data.pleiadesColors)) {
  for (const role of ['ink', 'icon', 'selection', 'current', 'action']) {
    if (!Object.hasOwn(colors, role)) throw new Error(`Missing pleiadesColors.${mode}.${role}`);
  }
}

const text = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const layers = state => shadow.map(layer =>
  `0 ${layer.y}px ${layer.blur}px 0 rgba(0, 0, 0, ${layer[state]})`).join(',\n              ');
const fragments = {
  ...geometry, ...titlebar, ...controls,
  active: layers('active'), backdrop: layers('backdrop'),
  icons: text('../core/assets/window-controls.css').trimEnd(),
};
function render(path) {
  const result = text(path).replace(/\{\{(\w+)\}\}/g, (_, name) => {
    if (!Object.hasOwn(fragments, name)) throw new Error(`Unknown window metric: ${name}`);
    return String(fragments[name]);
  });
  if (result.includes('{{')) throw new Error(`Unresolved window metric in ${path}`);
  return result;
}

const { $schema: _schema, ...tokens } = data;
const kebab = name => name.replace(/[A-Z]/g, char => '-' + char.toLowerCase());
const block = (selector, variables) => `${selector} {\n${Object.entries(variables).map(([key, value]) => `  ${key}: ${value};`).join('\n')}\n}\n`;
const cssVariables = (object, convert = value => value) => Object.fromEntries(
  Object.entries(object).map(([key, value]) => [`--p-${kebab(key)}`, convert(value)]),
);
const palette = (scheme, colors = tokens.colors) => ({
  'color-scheme': scheme,
  ...cssVariables(colors[scheme]),
  '--p-accent-ui': colors[scheme].accent,
  '--p-font-family': colors === tokens.modernColors ? tokens.typography.modernFontFamily : tokens.typography.fontFamily,
});
const modern = '[data-pleiades-palette="modern"]';
const pleiades = '[data-pleiades-palette="pleiades"]';
const profile = tokens.pleiades;
const profileColors = scheme => ({
  ...palette(scheme, tokens.pleiadesColors),
  '--p-accent-ui': tokens.pleiadesColors[scheme].action,
  '--p-accent-text': tokens.pleiadesColors[scheme].accent,
  '--p-font-family': profile.fontFamily,
});
const profileMetrics = {
  ...cssVariables(profile.metrics, value => `${value}px`),
  '--p-font-size': `${profile.fontSize}px`,
  '--p-font-weight': profile.fontWeight,
  '--p-font-weight-strong': profile.fontWeight + tokens.typography.fontWeightStrong - tokens.typography.fontWeight,
  '--p-font-secondary': `${profile.fontSize - 2}px`,
  '--p-font-heading': `${profile.fontSize + 2}px`,
  '--p-line-height': profile.lineHeight,
  '--p-editor-font-family': profile.fontFamily,
  '--p-editor-font-size': `${profile.editorFontSize}px`,
  '--p-editor-font-weight': profile.editorFontWeight,
  '--p-editor-line-height': profile.editorLineHeight,
  '--p-duration': `${profile.durationMs}ms`,
  '--p-popover-duration': `${profile.popoverMs}ms`,
  '--p-panel-duration': `${profile.panelMs}ms`,
};
const darkDefaults = [
  block(`:root${pleiades}:not([data-pleiades-theme])`, profileColors('dark')),
  block(':root:not([data-pleiades-theme])', palette('dark')),
  block(`:root${modern}:not([data-pleiades-theme])`, palette('dark', tokens.modernColors)),
].join('').trimEnd().split('\n').map(line => `  ${line}`).join('\n');

const css = '/* Generated by npm run tokens. */\n' +
  block(':root', {
    ...palette('light'),
    ...cssVariables(tokens.geometry, value => `${value}px`),
    ...cssVariables(tokens.density.comfortable, value => `${value}px`),
    ...cssVariables(tokens.typography, (value) => value),
    '--p-font-size': `${tokens.typography.fontSize}px`,
    '--p-font-secondary': `${tokens.typography.fontSecondary}px`,
    '--p-editor-font-family': tokens.typography.fontFamily,
    '--p-editor-font-size': `${tokens.typography.editorFontSize}px`,
    '--p-code-font-family': tokens.typography.monospace,
    '--p-code-font-size': `${tokens.typography.codeFontSize}px`,
    '--p-code-font-ligatures': 'none',
    '--p-font-heading': `${tokens.typography.fontHeading}px`,
    '--p-duration': `${tokens.motion.durationMs}ms`,
    '--p-caret-duration': `${tokens.motion.caretDurationMs}ms`,
    ...Object.fromEntries(tokens.spacing.map(value => [`--p-space-${value}`, `${value}px`])),
  }) +
  block('[data-pleiades-theme="dark"]', palette('dark')) +
  block('[data-pleiades-theme="light"]', palette('light')) +
  block(pleiades, { ...profileMetrics, ...profileColors('light') }) +
  block(`${pleiades}[data-pleiades-theme="dark"]`, profileColors('dark')) +
  block(modern, palette('light', tokens.modernColors)) +
  block(`${modern}[data-pleiades-theme="dark"]`, palette('dark', tokens.modernColors)) +
  block('[data-pleiades-density="compact"]', cssVariables(tokens.density.compact, value => `${value}px`)) +
  block('[data-pleiades-motion="off"]', { '--p-duration': '0ms', '--p-caret-duration': '0ms', '--p-popover-duration': '0ms', '--p-panel-duration': '0ms' }) +
  `@media (prefers-color-scheme: dark) {\n${darkDefaults}\n}\n` +
  '@media (prefers-reduced-motion: reduce) {\n  :root, [data-pleiades-palette] { --p-duration: 0ms; --p-caret-duration: 0ms; --p-popover-duration: 0ms; --p-panel-duration: 0ms; }\n}\n';

for (const [path, content] of [
  ['../packages/design/tokens.json', JSON.stringify(data, null, 2) + '\n'],
  ['../packages/desktop/src/styles.css', render('../packages/desktop/styles.css.in')],
  ['../crates/pleiades-desktop/src/window_chrome.css', render('../crates/pleiades-desktop/window_chrome.css.in')],
  ['../packages/design/src/generated.ts', `// Generated by npm run tokens.\nexport const tokens = ${JSON.stringify(tokens, null, 2)} as const;\n`],
  ['../packages/theme/src/styles.css', css],
]) {
  const url = new URL(path, import.meta.url);
  if (process.argv.includes('--check')) {
    if (readFileSync(url, 'utf8') !== content) throw new Error(`Regenerate ${path} with npm run tokens`);
  } else {
    if (!existsSync(url) || readFileSync(url, 'utf8') !== content) writeFileSync(url, content);
  }
}
