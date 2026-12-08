import { invoke, isTauri } from '@tauri-apps/api/core';

export interface SystemFont {
  family: string;
  monospace: boolean;
  variable: boolean;
  weights: readonly number[];
}

let pending: Promise<readonly SystemFont[]> | undefined;

/** Enumerate once per webview unless the user explicitly requests a refresh. */
export function getSystemFonts(refresh = false): Promise<readonly SystemFont[]> {
  if (!isTauri()) return Promise.resolve([]);
  if (!pending || refresh) {
    const request = invoke<readonly SystemFont[]>('plugin:pleiades-desktop|system_fonts', { refresh });
    pending = request;
    void request.catch(() => { if (pending === request) pending = undefined; });
  }
  return pending;
}
