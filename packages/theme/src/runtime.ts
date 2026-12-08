import { defaultTheme, parseTheme } from './settings.js';
import type { ThemeConfig } from './settings.js';

export interface ThemeSnapshot {
  revision: number;
  text: string | null;
}
export interface ThemeSource {
  listen(receive: (value: ThemeSnapshot) => void): Promise<() => void>;
  snapshot(): Promise<ThemeSnapshot>;
}
export interface ThemeState {
  settings: ThemeConfig;
  status: 'default' | 'shared' | 'invalid' | 'unavailable';
  error?: string;
}

export const initialThemeState: ThemeState = Object.freeze({ settings: defaultTheme, status: 'default' });

/** Begin listening before reading the snapshot so startup edits cannot be lost. */
export function subscribeTheme(source: ThemeSource, notify: (state: ThemeState) => void) {
  let active = true;
  let revision = -1;
  let state = initialThemeState;
  let unlisten: (() => void) | undefined;
  const receive = (snapshot: ThemeSnapshot) => {
    if (!active || !Number.isSafeInteger(snapshot.revision) || snapshot.revision <= revision) return;
    revision = snapshot.revision;
    try {
      state = snapshot.text === null
        ? initialThemeState
        : { settings: parseTheme(snapshot.text), status: 'shared' };
    } catch (error) {
      state = { settings: state.settings, status: 'invalid', error: String(error) };
    }
    notify(state);
  };
  void (async () => {
    try {
      const dispose = await source.listen(receive);
      if (!active) {
        dispose();
        return;
      }
      unlisten = dispose;
      receive(await source.snapshot());
    } catch (error) {
      if (active && revision < 0) notify({ settings: state.settings, status: 'unavailable', error: String(error) });
    }
  })();
  return () => {
    active = false;
    unlisten?.();
  };
}
