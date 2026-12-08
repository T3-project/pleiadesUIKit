import { invoke, isTauri } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import type { ThemeSnapshot, ThemeSource } from './runtime.js';

export function tauriThemeSource(): ThemeSource | undefined {
  if (!isTauri()) return undefined;
  return {
    listen: receive => getCurrentWindow().listen<ThemeSnapshot>('pleiades:theme', event => receive(event.payload)),
    snapshot: () => invoke<ThemeSnapshot>('plugin:pleiades-desktop|theme_snapshot'),
  };
}
