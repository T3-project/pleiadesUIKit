import { tokens } from '@pleiades/design';

export interface FontTypography {
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: number;
  lineHeight?: number;
}

export interface TypographyOverrides {
  ui?: FontTypography;
  editor?: FontTypography;
  code?: FontTypography & { ligatures?: boolean };
}

export interface ResolvedTypography {
  ui: Required<FontTypography>;
  editor: Required<FontTypography>;
  code: Required<FontTypography & { ligatures?: boolean }>;
}

const { typography: type } = tokens;
const builtIn: ResolvedTypography = {
  ui: { fontFamily: 'system-ui', fontSize: type.fontSize, fontWeight: type.fontWeight, lineHeight: type.lineHeight },
  editor: { fontFamily: 'system-ui', fontSize: type.editorFontSize, fontWeight: type.editorFontWeight, lineHeight: type.editorLineHeight },
  code: { fontFamily: 'monospace', fontSize: type.codeFontSize, fontWeight: type.codeFontWeight, lineHeight: type.codeLineHeight, ligatures: false },
};

/** Strip unset fields when combining independently controlled application settings. */
export function mergeTypography(...layers: (TypographyOverrides | undefined)[]): TypographyOverrides {
  const fields = <K extends keyof TypographyOverrides>(key: K) => Object.fromEntries(
    layers.flatMap(layer => Object.entries(layer?.[key] ?? {}).filter(([, field]) => field !== undefined)),
  ) as NonNullable<TypographyOverrides[K]>;
  return { ui: fields('ui'), editor: fields('editor'), code: fields('code') };
}

export function resolveTypography(...layers: (TypographyOverrides | undefined)[]): ResolvedTypography {
  const values = mergeTypography(...layers);
  return {
    ui: { ...builtIn.ui, ...values.ui },
    editor: { ...builtIn.editor, ...values.editor },
    code: { ...builtIn.code, ...values.code },
  };
}

function familyStack(family: string, fallback: string, defaultFamily = 'system-ui'): string {
  if (family === defaultFamily) return fallback;
  if (['system-ui', 'serif', 'sans-serif', 'monospace'].includes(family)) return family;
  return `${JSON.stringify(family)}, ${fallback}`;
}

export function typographyProperties({ ui, editor, code }: ResolvedTypography, modern: boolean, pleiades = false) {
  const family = pleiades ? tokens.pleiades.fontFamily : modern ? type.modernFontFamily : type.fontFamily;
  const codeFamily = familyStack(code.fontFamily, type.monospace, 'monospace');
  return {
    '--p-font-family': familyStack(ui.fontFamily, family),
    '--p-font-size': `${ui.fontSize}px`,
    '--p-font-secondary': `${Math.max(11, ui.fontSize - 2)}px`,
    '--p-font-heading': `${ui.fontSize + type.fontHeading - type.fontSize}px`,
    '--p-font-weight': String(ui.fontWeight),
    '--p-font-weight-strong': String(Math.min(900, ui.fontWeight + type.fontWeightStrong - type.fontWeight)),
    '--p-line-height': String(ui.lineHeight),
    '--p-editor-font-family': familyStack(editor.fontFamily, family),
    '--p-editor-font-size': `${editor.fontSize}px`,
    '--p-editor-font-weight': String(editor.fontWeight),
    '--p-editor-line-height': String(editor.lineHeight),
    '--p-code-font-family': codeFamily,
    '--p-monospace': codeFamily,
    '--p-code-font-size': `${code.fontSize}px`,
    '--p-code-font-weight': String(code.fontWeight),
    '--p-code-line-height': String(code.lineHeight),
    '--p-code-font-ligatures': code.ligatures ? 'normal' : 'none',
  };
}
