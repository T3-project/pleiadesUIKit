import { contrastRatio, readableAccent, tokens } from '@pleiades/design';
import type { ColorMode, ColorScheme, Density } from '@pleiades/design';
import schema from './theme.schema.json' with { type: 'json' };

export interface ThemeOverrides {
  appearance?: {
    mode?: ColorMode;
    accent?: string;
    density?: Density;
    controlRadius?: number;
    panelRadius?: number;
    fontFamily?: string;
    fontSize?: number;
    fontWeight?: number;
  };
  window?: { radius?: number; controlPlacement?: 'system' | 'left' | 'right' };
  motion?: {
    enabled?: boolean;
    durationMs?: number;
    caretDurationMs?: number;
    smoothCaret?: boolean;
    smoothScrolling?: boolean;
  };
}
export type ThemeConfig = ThemeOverrides & { schemaVersion: 1 };
export interface ResolvedTheme {
  scheme: ColorScheme;
  appearance: Required<NonNullable<ThemeOverrides['appearance']>>;
  window: Required<NonNullable<ThemeOverrides['window']>>;
  motion: Required<NonNullable<ThemeOverrides['motion']>>;
  css: Readonly<Record<string, string>>;
}

type SchemaRule = {
  type?: 'object' | 'string' | 'boolean' | 'integer';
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
      if (typeof value !== 'number' || !Number.isInteger(value) || value < rule.minimum! || value > rule.maximum!) {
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

export function resolveTheme(
  shared: ThemeConfig = defaultTheme,
  overrides: ThemeOverrides = {},
  preferences: { dark: boolean; reducedMotion: boolean } = { dark: false, reducedMotion: false },
): ResolvedTheme {
  const application = {
    appearance: present(overrides.appearance),
    window: present(overrides.window),
    motion: present(overrides.motion),
  };
  validate({ schemaVersion: 1, ...application }, schema as SchemaRule, 'override');

  const appearance = {
    mode: 'system' as ColorMode,
    density: 'comfortable' as Density,
    controlRadius: tokens.geometry.controlRadius,
    panelRadius: tokens.geometry.panelRadius,
    fontFamily: 'system-ui',
    fontSize: tokens.typography.fontSize,
    fontWeight: tokens.typography.fontWeight,
    ...shared.appearance,
    ...application.appearance,
  };
  const scheme = appearance.mode === 'system' ? preferences.dark ? 'dark' : 'light' : appearance.mode;
  const palette = tokens.colors[scheme];
  const accent = application.appearance.accent ?? shared.appearance?.accent ?? palette.accent;
  const controlAccent = readableAccent(accent, palette.surface, palette.text, 3);
  const strongForeground = contrastRatio(controlAccent, '#000000') >= contrastRatio(controlAccent, '#ffffff')
    ? '#000000'
    : '#ffffff';
  const window = { radius: tokens.geometry.windowRadius, controlPlacement: 'system' as const, ...shared.window, ...application.window };
  const motion = {
    enabled: true,
    durationMs: tokens.motion.durationMs,
    caretDurationMs: tokens.motion.caretDurationMs,
    smoothCaret: true,
    smoothScrolling: true,
    ...shared.motion,
    ...application.motion,
  };
  motion.enabled &&= !preferences.reducedMotion;
  motion.smoothCaret &&= motion.enabled;
  motion.smoothScrolling &&= motion.enabled;
  const font = appearance.fontFamily === 'system-ui' ? tokens.typography.fontFamily
    : `"${appearance.fontFamily}", ${tokens.typography.fontFamily}`;
  return {
    scheme, appearance: { ...appearance, accent }, window, motion,
    css: {
      '--p-accent': accent,
      '--p-accent-ui': controlAccent,
      '--p-on-accent': strongForeground,
      '--p-focus': readableAccent(accent, palette.surface, palette.text),
      '--p-control-radius': `${appearance.controlRadius}px`,
      '--p-panel-radius': `${appearance.panelRadius}px`,
      '--p-window-radius': `${window.radius}px`,
      '--p-font-family': font,
      '--p-font-size': `${appearance.fontSize}px`,
      '--p-font-secondary': `${Math.max(11, appearance.fontSize - 2)}px`,
      '--p-font-weight': String(appearance.fontWeight),
      '--p-duration': `${motion.enabled ? motion.durationMs : 0}ms`,
      '--p-caret-duration': `${motion.enabled ? motion.caretDurationMs : 0}ms`,
    },
  };
}
