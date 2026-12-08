import { describe, expect, it } from 'vitest';
import { contrastRatio, tokens } from '@pleiades/design';
import { modernThemeDefaults, parseTheme, resolveTheme, subscribeTheme } from '@pleiades/theme';
import type { ThemeSnapshot, ThemeState } from '@pleiades/theme';

describe('design tokens and theme settings', () => {
  it('resolves UI, editor and code independently and keeps legacy UI settings valid', () => {
    const saved = parseTheme(JSON.stringify({
      schemaVersion: 1,
      appearance: { fontSize: 16, fontFamily: 'Adwaita Sans' },
      window: { titlebarHeight: 42 },
      typography: { ui: { lineHeight: 1.5 }, editor: { fontFamily: 'Élégant Sans', fontSize: 20 }, code: { ligatures: true } },
    }));
    const theme = resolveTheme(saved, { typography: { ui: { fontSize: 17 }, editor: { fontWeight: 600 } } });
    expect(theme.typography.ui).toEqual({ fontSize: 17, fontFamily: 'Adwaita Sans', fontWeight: 400, lineHeight: 1.5 });
    expect(theme.typography.editor).toMatchObject({ fontSize: 20, fontFamily: 'Élégant Sans', fontWeight: 600 });
    expect(theme.typography.code.fontSize).toBe(14);
    expect(theme.css['--p-code-font-ligatures']).toBe('normal');
    expect(theme.css['--p-header-height']).toBe('42px');
    expect(theme.css['--p-editor-font-family']).toContain('"Élégant Sans",');
  });

  it('keeps reduced motion enabled by the platform even when the app enables motion', () => {
    const theme = resolveTheme(undefined, { motion: { enabled: true, reducedMotion: false } }, { dark: false, reducedMotion: true });
    expect(theme.motion).toMatchObject({ enabled: false, reducedMotion: true });
  });

  it.each(['default', 'modern'] as const)('provides AA contrast with the %s palette', palette => {
    for (const mode of ['light', 'dark'] as const) {
      const colors = (palette === 'modern' ? tokens.modernColors : tokens.colors)[mode];
      for (const background of [colors.bg, colors.surface, colors.surfaceRaised]) {
        expect(contrastRatio(colors.text, background)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(colors.muted, background)).toBeGreaterThanOrEqual(4.5);
      }
      for (const accent of [colors.surface, '#000000', '#ffffff', '#d9b653']) {
        const theme = resolveTheme(undefined, { appearance: { mode, palette, accent } });
        const { css } = theme;
        expect(css['--p-accent']).toBe(accent);
        expect(contrastRatio(css['--p-on-accent'], css['--p-accent-ui'])).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(css['--p-focus'], colors.surface)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('layers Modern defaults beneath shared settings and per-app overrides', () => {
    const preferences = { dark: true, reducedMotion: false };
    const modern = resolveTheme(undefined, undefined, preferences, modernThemeDefaults);
    expect(modern.appearance.palette).toBe('modern');
    expect(modern.appearance.density).toBe('compact');
    expect(modern.appearance.accent).toBe(tokens.modernColors.dark.accent);
    expect(modern.css['--p-font-family']).toBe(tokens.typography.modernFontFamily);

    const shared = parseTheme('{"schemaVersion":1,"appearance":{"palette":"default","workspaceGap":8,"workspaceInset":0}}');
    const applied = resolveTheme(shared, undefined, preferences, modernThemeDefaults);
    expect(applied.appearance.palette).toBe('default');
    expect(applied.css['--p-workspace-gap']).toBe('8px');
    expect(applied.css['--p-workspace-inset']).toBe('0px');

    const overridden = resolveTheme(shared, { appearance: { palette: 'modern', workspaceGap: 4 } }, preferences, modernThemeDefaults);
    expect(overridden.appearance.palette).toBe('modern');
    expect(overridden.css['--p-workspace-gap']).toBe('4px');
  });

  it('migrates v0 appearance, preserves zero and honors explicit app overrides and reduced motion', () => {
    const saved = parseTheme('{"schemaVersion":0,"mode":"dark","accent":"#d9b653","density":"compact","window":{"radius":0}}');
    const theme = resolveTheme(saved, { appearance: { controlRadius: 0 } }, { dark: false, reducedMotion: true });
    expect(theme.scheme).toBe('dark');
    expect(theme.appearance.density).toBe('compact');
    expect(theme.css['--p-control-radius']).toBe('0px');
    expect(theme.css['--p-window-radius']).toBe('0px');
    expect(theme.css['--p-caret-duration']).toBe('0ms');
    expect(theme.motion.smoothCaret).toBe(false);
  });

  it.each([
    '{"schemaVersion":2}',
    '{"schemaVersion":1,"window":{"titlebarHeight":24}}',
    '{"schemaVersion":1,"typography":{"code":{"fontFamily":"name; color:red"}}}',
    '{"schemaVersion":1,"typography":{"ui":{"lineHeight":3}}}',
    '{"schemaVersion":1,"typography":{"editor":{"fontSize":14.2}}}',
    '{"schemaVersion":1,"appearance":{"palette":"custom"}}',
    '{"schemaVersion":1,"appearance":{"workspaceGap":9}}',
    '{"schemaVersion":1,"appearance":{"workspaceInset":-1}}',
    '{"schemaVersion":1,"appearance":{"accent":"url(https://example.org)"}}',
    '{"schemaVersion":1,"appearance":{"fontFamily":"x; color:red"}}',
    '{"schemaVersion":1,"appearance":{"controlRadius":-1}}',
    '{"schemaVersion":1,"motion":{"durationMs":1.5}}',
    '{"schemaVersion":1,"__proto__":{}}',
  ])('rejects invalid data %s', json => expect(() => parseTheme(json)).toThrow());
});

describe('theme subscription', () => {
  it('keeps the latest good revision across errors and ignores stale startup responses', async () => {
    let receive!: (snapshot: ThemeSnapshot) => void;
    let finish!: (snapshot: ThemeSnapshot) => void;
    let disposed = false;
    const changes: ThemeState[] = [];
    const stop = subscribeTheme({
      listen: async callback => {
        receive = callback;
        return () => { disposed = true; };
      },
      snapshot: () => new Promise(resolve => { finish = resolve; }),
    }, state => changes.push(state));
    await Promise.resolve();
    receive({ revision: 2, text: '{"schemaVersion":1,"appearance":{"controlRadius":0}}' });
    receive({ revision: 3, text: '{' });
    finish({ revision: 1, text: null });
    await Promise.resolve();
    expect(changes.map(state => state.status)).toEqual(['shared', 'invalid']);
    expect(changes[1].settings.appearance?.controlRadius).toBe(0);
    receive({ revision: 4, text: null });
    expect(changes.at(-1)?.status).toBe('default');
    stop();
    receive({ revision: 5, text: '{"schemaVersion":1}' });
    expect(changes).toHaveLength(3);
    expect(disposed).toBe(true);
  });
});
