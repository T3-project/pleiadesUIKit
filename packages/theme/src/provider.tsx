import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { resolveTheme } from './settings.js';
import type { ResolvedTheme, ThemeOverrides } from './settings.js';
import { initialThemeState, subscribeTheme } from './runtime.js';
import type { ThemeSource, ThemeState } from './runtime.js';

const ThemeContext = createContext<{ theme: ResolvedTheme; shared: ThemeState } | null>(null);
const useDocumentEffect = typeof document === 'undefined' ? useEffect : useLayoutEffect;

function media(query: string) {
  return typeof matchMedia === 'function' ? matchMedia(query) : undefined;
}

/** Mount one provider per webview. Portaled dialogs inherit the document tokens. */
export function ThemeProvider({ children, source, defaults, overrides }: {
  children: ReactNode;
  source?: ThemeSource;
  defaults?: ThemeOverrides;
  overrides?: ThemeOverrides;
}) {
  const [shared, setShared] = useState(initialThemeState);
  const [system] = useState(() => ({ dark: media('(prefers-color-scheme: dark)'), motion: media('(prefers-reduced-motion: reduce)') }));
  const readPreferences = () => ({ dark: system.dark?.matches ?? false, reducedMotion: system.motion?.matches ?? false });
  const [preferences, setPreferences] = useState(readPreferences);
  const theme = useMemo(
    () => resolveTheme(shared.settings, overrides, preferences, defaults),
    [shared.settings, overrides, preferences, defaults],
  );

  useEffect(() => {
    const update = () => setPreferences({ dark: system.dark?.matches ?? false, reducedMotion: system.motion?.matches ?? false });
    system.dark?.addEventListener('change', update);
    system.motion?.addEventListener('change', update);
    update();
    return () => {
      system.dark?.removeEventListener('change', update);
      system.motion?.removeEventListener('change', update);
    };
  }, [system]);
  useEffect(() => {
    setShared(initialThemeState);
    if (source) return subscribeTheme(source, setShared);
  }, [source]);
  const previousTypography = useRef('');
  useDocumentEffect(() => {
    const root = document.documentElement;
    const attributes = {
      'data-pleiades-theme': theme.scheme,
      'data-pleiades-palette': theme.appearance.palette,
      'data-pleiades-density': theme.appearance.density,
      'data-pleiades-motion': theme.motion.enabled ? 'on' : 'off',
    };
    const originalAttributes = Object.entries(attributes).map(([name]) => [name, root.getAttribute(name)] as const);
    const originalStyles = Object.keys(theme.css).map(name => [name, root.style.getPropertyValue(name), root.style.getPropertyPriority(name)] as const);
    for (const [name, value] of Object.entries(attributes)) root.setAttribute(name, value);
    for (const [name, value] of Object.entries(theme.css)) root.style.setProperty(name, value);
    const typography = JSON.stringify(theme.typography) + theme.css['--p-font-family'];
    if (typography !== previousTypography.current) {
      previousTypography.current = typography;
      document.defaultView?.dispatchEvent(new Event('pleiades:typography'));
    }
    return () => {
      for (const [name, value] of originalAttributes) {
        if (value === null) root.removeAttribute(name);
        else root.setAttribute(name, value);
      }
      for (const [name, value, priority] of originalStyles) root.style.setProperty(name, value, priority);
    };
  }, [theme]);

  const value = useMemo(() => ({ theme, shared }), [theme, shared]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme requires ThemeProvider');
  return value;
}
