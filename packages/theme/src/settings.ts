import { contrastRatio, readableAccent, tokens } from '@pleiades/design';
import type { ColorMode, ColorScheme, Density, ThemePalette } from '@pleiades/design';
import { mergeTypography, resolveTypography, typographyProperties } from './typography.js';
import type { ResolvedTypography, TypographyOverrides } from './typography.js';
import schema from './theme.schema.json' with { type: 'json' };

export interface ThemeOverrides {
  appearance?: {
    mode?: ColorMode;
    palette?: ThemePalette;
    accent?: string;
    density?: Density;
    controlRadius?: number;
    panelRadius?: number;
    workspaceGap?: number;
    workspaceInset?: number;
    fontFamily?: string;
    fontSize?: number;
    fontWeight?: number;
  };
  window?: { radius?: number; titlebarHeight?: number; controlPlacement?: 'system' | 'left' | 'right' };
  typography?: TypographyOverrides;
  motion?: {
    enabled?: boolean;
    durationMs?: number;
    caretDurationMs?: number;
    smoothCaret?: boolean;
    smoothScrolling?: boolean;
    reducedMotion?: boolean;
  };
}
export type ThemeConfig = ThemeOverrides & { schemaVersion: 1 };
export interface ResolvedTheme {
  scheme: ColorScheme;
  typography: ResolvedTypography;
  appearance: Required<NonNullable<ThemeOverrides['appearance']>>;
  window: Required<NonNullable<ThemeOverrides['window']>>;
  motion: Required<NonNullable<ThemeOverrides['motion']>>;
  css: Readonly<Record<string, string>>;
}

type SchemaRule = {
  type?: 'object' | 'string' | 'boolean' | 'integer' | 'number';
  const?: unknown;
  enum?: readonly string[];
  properties?: Record<string, SchemaRule>;
  required?: readonly string[];
  pattern?: string;
  minimum?: number;
  maximum?: number;
};

function validate(value: unknown, rule: SchemaRule, path: string): void {
  if ('const' in rule && value !== rule.const) throw new Error(`Unsupported ${path}`);
  if (rule.enum && (typeof value !== 'string' || !rule.enum.includes(value))) {
    throw new Error(`Invalid ${path}`);
  }
  switch (rule.type) {
    case 'object': {
      if (typeof value !== 'object' || !value || Array.isArray(value)) throw new Error(`Invalid ${path}`);
      for (const key of rule.required ?? []) {
        if (!Object.hasOwn(value, key)) throw new Error(`Missing ${path}.${key}`);
      }
      for (const [key, nested] of Object.entries(value)) {
        if (!rule.properties || !Object.hasOwn(rule.properties, key)) throw new Error(`Unknown ${path}.${key}`);
        validate(nested, rule.properties[key], `${path}.${key}`);
      }
      break;
    }
    case 'integer':
    case 'number':
      if (typeof value !== 'number' || !Number.isFinite(value)
        || (rule.type === 'integer' && !Number.isInteger(value)) || value < rule.minimum! || value > rule.maximum!) {
        throw new Error(`Invalid ${path}`);
      }
      break;
    case 'boolean':
      if (typeof value !== 'boolean') throw new Error(`Invalid ${path}`);
      break;
    case 'string':
      if (typeof value !== 'string' || (rule.pattern && !new RegExp(rule.pattern, 'u').test(value))) {
        throw new Error(`Invalid ${path}`);
      }
      break;
  }
}

export const defaultTheme: ThemeConfig = Object.freeze({ schemaVersion: 1 });
export const modernThemeDefaults: ThemeOverrides = Object.freeze({
  appearance: Object.freeze({ palette: 'modern', density: 'compact' }),
});

export const pleiadesThemeDefaults: ThemeOverrides = Object.freeze({
  appearance: Object.freeze({ palette: 'pleiades', density: 'comfortable', workspaceInset: 0 }),
  window: Object.freeze({ titlebarHeight: tokens.pleiades.metrics.panelToolbarHeight }),
});

export function parseTheme(text: string): ThemeConfig {
  const value: unknown = JSON.parse(text);
  const migrated = migrate(value);
  validate(migrated, schema as SchemaRule, 'theme');
  return migrated as ThemeConfig;
}

function migrate(value: unknown): unknown {
  if (!value || typeof value !== 'object' || !('schemaVersion' in value) || value.schemaVersion !== 0) return value;
  // v0 used top-level appearance preferences.
  const { schemaVersion: _, mode, accent, density, ...rest } = value as Record<string, unknown>;
  return { ...rest, schemaVersion: 1, appearance: { ...rest.appearance as object, ...present({ mode, accent, density }) } };
}

function present<T extends object>(value: T | undefined): Partial<T> {
  return Object.fromEntries(Object.entries(value ?? {}).filter(([, property]) => property !== undefined)) as Partial<T>;
}

function validatedLayer(layer: ThemeOverrides, name: string) {
  const values = {
    appearance: present(layer.appearance),
    window: present(layer.window),
    typography: Object.fromEntries(Object.entries(layer.typography ?? {}).map(([kind, profile]) =>
      [kind, profile && typeof profile === 'object' && !Array.isArray(profile) ? present(profile) : profile],
    )) as TypographyOverrides,
    motion: present(layer.motion),
  };
  validate({ schemaVersion: 1, ...values }, schema as SchemaRule, name);
  return values;
}

export function resolveTheme(
  shared: ThemeConfig = defaultTheme,
  overrides: ThemeOverrides = {},
  preferences: { dark: boolean; reducedMotion: boolean } = { dark: false, reducedMotion: false },
  defaults: ThemeOverrides = {},
): ResolvedTheme {
  const baseline = validatedLayer(defaults, 'app theme default');
  const application = validatedLayer(overrides, 'override');

  const appearance = {
    mode: 'system' as ColorMode,
    palette: 'default' as ThemePalette,
    density: 'comfortable' as Density,
    controlRadius: tokens.geometry.controlRadius,
    panelRadius: tokens.geometry.panelRadius,
    workspaceGap: tokens.geometry.workspaceGap,
    workspaceInset: tokens.geometry.workspaceInset,
    fontFamily: 'system-ui',
    fontSize: tokens.typography.fontSize,
    fontWeight: tokens.typography.fontWeight,
    ...baseline.appearance,
    ...shared.appearance,
    ...application.appearance,
  };
  const scheme = appearance.mode === 'system' ? preferences.dark ? 'dark' : 'light' : appearance.mode;
  const pleiades = appearance.palette === 'pleiades';
  const profile = tokens.pleiades;
  const colors = pleiades ? tokens.pleiadesColors : appearance.palette === 'modern' ? tokens.modernColors : tokens.colors;
  const palette = colors[scheme];
  const accent = appearance.accent ?? palette.accent;
  const standard = pleiades && !appearance.accent;
  const controlAccent = standard ? tokens.pleiadesColors[scheme].action : readableAccent(accent, palette.surface, palette.text, 3);
  // The active navigation row is tinted towards the label color. Leave
  // extra headroom there, including when an app supplies a pale custom hue.
  const textAccent = pleiades && appearance.accent
    ? readableAccent(accent, palette.bg, palette.text, scheme === 'light' ? 6.2 : 7)
    : readableAccent(accent, palette.bg, palette.text);
  const strongForeground = contrastRatio(controlAccent, '#000000') >= contrastRatio(controlAccent, '#ffffff')
    ? '#000000'
    : '#ffffff';
  const window = { radius: tokens.geometry.windowRadius, titlebarHeight: tokens.geometry.headerHeight, controlPlacement: 'system' as const, ...baseline.window, ...shared.window, ...application.window };
  const motion = {
    enabled: true,
    durationMs: pleiades ? profile.durationMs : tokens.motion.durationMs,
    caretDurationMs: tokens.motion.caretDurationMs,
    smoothCaret: true,
    smoothScrolling: true,
    reducedMotion: false,
    ...baseline.motion,
    ...shared.motion,
    ...application.motion,
  };
  motion.reducedMotion ||= preferences.reducedMotion;
  motion.enabled &&= !motion.reducedMotion;
  motion.smoothCaret &&= motion.enabled;
  motion.smoothScrolling &&= motion.enabled;
  const typography = resolveTypography(pleiades ? {
    ui: { fontSize: profile.fontSize, fontWeight: profile.fontWeight, lineHeight: profile.lineHeight },
    editor: { fontSize: profile.editorFontSize, fontWeight: profile.editorFontWeight, lineHeight: profile.editorLineHeight },
  } : {}, ...[baseline, shared, application].map(layer => mergeTypography(
    { ui: { fontFamily: layer.appearance?.fontFamily, fontSize: layer.appearance?.fontSize, fontWeight: layer.appearance?.fontWeight } },
    layer.typography,
  )));
  return {
    scheme, typography,
    appearance: { ...appearance, accent, fontFamily: typography.ui.fontFamily, fontSize: typography.ui.fontSize, fontWeight: typography.ui.fontWeight },
    window, motion,
    css: {
      '--p-accent': accent,
      '--p-accent-ui': controlAccent,
      '--p-on-accent': standard ? palette.onAccent : strongForeground,
      '--p-accent-text': textAccent,
      ...(pleiades && appearance.accent ? {
        '--p-selection': 'color-mix(in srgb, var(--p-accent-text) 11%, var(--p-surface-raised))',
        '--p-current': 'color-mix(in srgb, var(--p-accent-text) 16%, var(--p-bg))',
      } : {}),
      '--p-focus': standard ? palette.focus : readableAccent(accent, palette.surface, palette.text),
      '--p-control-radius': `${appearance.controlRadius}px`,
      '--p-panel-radius': `${appearance.panelRadius}px`,
      '--p-workspace-gap': `${appearance.workspaceGap}px`,
      '--p-workspace-inset': `${appearance.workspaceInset}px`,
      '--p-window-radius': `${window.radius}px`,
      '--p-header-height': `${window.titlebarHeight}px`,
      ...typographyProperties(typography, appearance.palette === 'modern', pleiades),
      '--p-duration': `${motion.enabled ? motion.durationMs : 0}ms`,
      '--p-caret-duration': `${motion.enabled ? motion.caretDurationMs : 0}ms`,
    },
  };
}

export function isFontFamily(value: string): boolean {
  return fontFamilyPattern.test(value);
}

const fontFamilyPattern = new RegExp(schema.properties.typography.properties.ui.properties.fontFamily.pattern, 'u');
