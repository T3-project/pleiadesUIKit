import { useCallback, useEffect, useRef, useState } from 'react';
import { isTauri } from '@tauri-apps/api/core';
import { getCurrentWebview } from '@tauri-apps/api/webview';
import { APP_ZOOM_LEVELS, AppZoomController, normalizeZoom, stepZoom } from './zoom.js';

export interface AppZoomOptions {
  /** Key read on mount and updated after successful application. */
  storageKey?: string;
  /** Applied on mount when there is no saved level. */
  initialZoom?: number;
  shortcuts?: boolean;
  onError?: (message: string) => void;
}

export function zoomShortcut(event: KeyboardEvent, current: number): number | undefined {
  if (event.defaultPrevented || event.isComposing || event.keyCode === 229
    || event.altKey || !(event.ctrlKey || event.metaKey)) return undefined;
  if (event.key === '-' || event.code === 'NumpadSubtract') return stepZoom(current, -1);
  if (event.key === '+' || event.key === '=' || event.code === 'NumpadAdd') return stepZoom(current, 1);
  if (event.key === '0' || event.code === 'Digit0' || event.code === 'Numpad0') return 1;
  return undefined;
}

function readZoom(storageKey: string | undefined, initial: number): number {
  if (!storageKey) return normalizeZoom(initial);
  try {
    const value = localStorage.getItem(storageKey);
    return normalizeZoom(value === null ? initial : Number(value));
  } catch {
    return normalizeZoom(initial);
  }
}

function saveZoom(storageKey: string | undefined, level: number): void {
  if (!storageKey) return;
  try {
    localStorage.setItem(storageKey, String(level));
  } catch {
    // Zoom still works when app storage is blocked or full.
  }
}

/** Mount once per webview. Persist only zoom levels the renderer applied successfully. */
export function useAppZoom({ storageKey, initialZoom = 1, shortcuts = true, onError }: AppZoomOptions = {}) {
  const startup = useRef({ storageKey, initialZoom });
  const errorHandler = useRef(onError);
  errorHandler.current = onError;
  const controller = useRef<AppZoomController | null>(null);
  const [zoom, setAppliedZoom] = useState(1);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    const native = isTauri();
    const options = startup.current;
    const initial = readZoom(options.storageKey, options.initialZoom);
    const previousZoom = root.style.zoom;
    const previousVariable = root.style.getPropertyValue('--p-app-zoom');
    const previousCssVariable = root.style.getPropertyValue('--p-css-zoom');
    setReady(false);
    const publish = (level: number) => {
      root.style.setProperty('--p-app-zoom', String(level));
      root.style.setProperty('--p-css-zoom', String(native ? 1 : level));
      saveZoom(options.storageKey, level);
      setAppliedZoom(level);
      window.dispatchEvent(new Event('pleiades:app-zoom'));
      // Browser CSS zoom does not emit a viewport resize.
      if (!native) window.dispatchEvent(new Event('resize'));
    };
    const next = new AppZoomController(async level => {
      if (native) await getCurrentWebview().setZoom(level);
      else root.style.zoom = String(level);
    }, publish, error => {
      errorHandler.current?.(`Could not change application zoom: ${String(error)}`);
    }, () => setReady(true));
    controller.current = next;
    root.style.setProperty('--p-app-zoom', '1');
    root.style.setProperty('--p-css-zoom', '1');
    if (!native) root.style.zoom = '1';
    setAppliedZoom(1);
    // Defer startup until the live effect instance is known, so a Strict Mode
    // probe does not start an independent native zoom request.
    queueMicrotask(() => next.request(initial));

    return () => {
      next.dispose();
      if (controller.current === next) controller.current = null;
      if (!native) root.style.zoom = previousZoom;
      if (previousVariable) root.style.setProperty('--p-app-zoom', previousVariable);
      else root.style.removeProperty('--p-app-zoom');
      if (previousCssVariable) root.style.setProperty('--p-css-zoom', previousCssVariable);
      else root.style.removeProperty('--p-css-zoom');
    };
  }, []);

  useEffect(() => {
    if (!shortcuts) return;
    const handleShortcut = (event: KeyboardEvent) => {
      const current = controller.current;
      if (!current) return;
      const level = zoomShortcut(event, current.requested);
      if (level === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      current.request(level);
    };
    document.addEventListener('keydown', handleShortcut);
    return () => document.removeEventListener('keydown', handleShortcut);
  }, [shortcuts]);

  const setZoom = useCallback((level: number) => controller.current?.request(level), []);
  const zoomIn = useCallback(() => {
    const current = controller.current;
    if (current) current.request(stepZoom(current.requested, 1));
  }, []);
  const zoomOut = useCallback(() => {
    const current = controller.current;
    if (current) current.request(stepZoom(current.requested, -1));
  }, []);
  const resetZoom = useCallback(() => setZoom(1), [setZoom]);

  return {
    zoom, ready, zoomIn, zoomOut, resetZoom, setZoom,
    canZoomIn: zoom < APP_ZOOM_LEVELS.at(-1)!,
    canZoomOut: zoom > APP_ZOOM_LEVELS[0],
  };
}
