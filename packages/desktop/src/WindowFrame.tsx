import {
  createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState,
  type HTMLAttributes, type MouseEvent, type ReactNode,
} from 'react';
import { invoke, isTauri } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { attachCloseBridge, CloseContext, CloseCoordinator, requestNativeClose } from './close.js';
import { resolveDecorationLayout } from './decoration-layout.js';
import type { ControlPlacement } from './decoration-layout.js';

type AppWindow = ReturnType<typeof getCurrentWindow>;
type ResizeDirection = Parameters<AppWindow['startResizeDragging']>[0];

interface FrameState {
  tiled: boolean;
  maximized?: boolean | null;
  fullscreen?: boolean | null;
  decorationLayout?: string | null;
}

interface WindowState extends FrameState {
  maximized: boolean;
  fullscreen: boolean;
  focused: boolean;
}

interface WindowChrome {
  native: boolean;
  state: WindowState;
  close: () => void;
  minimize: () => void;
  toggleMaximize: () => void;
  drag: (event: MouseEvent<HTMLElement>) => void;
}

const ChromeContext = createContext<WindowChrome | null>(null);
const floatingState: WindowState = { tiled: false, maximized: false, fullscreen: false, focused: true };

const resizeDirections: ResizeDirection[] = [
  'North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest',
];

const interactiveSelector = [
  'button', 'input', 'textarea', 'select', 'label', 'summary', 'a[href]',
  '[contenteditable]:not([contenteditable="false"])', '[tabindex]', '[role="button"]',
  '[role="textbox"]', '[role="menu"]', '[role="tab"]', '[role="toolbar"]', '[data-window-no-drag]',
].join(', ');

function useWindowChrome() {
  const chrome = useContext(ChromeContext);
  if (!chrome) throw new Error('Window chrome requires a WindowFrame ancestor.');
  return chrome;
}

export interface WindowControlsLabels {
  group: string;
  close: string;
  minimize: string;
  maximize: string;
  restore: string;
  unavailable: string;
}

const defaultLabels: WindowControlsLabels = {
  group: 'Window controls',
  close: 'Close window',
  minimize: 'Minimize window',
  maximize: 'Maximize window',
  restore: 'Restore window',
  unavailable: 'Available in the desktop app',
};

export interface WindowControlsProps extends HTMLAttributes<HTMLDivElement> {
  labels?: Partial<WindowControlsLabels>;
  side?: 'left' | 'right';
  placement?: ControlPlacement;
}

export function WindowControls({
  labels, side, placement, className = '', ...props
}: WindowControlsProps) {
  const chrome = useWindowChrome();
  const strings = { ...defaultLabels, ...labels };
  const layout = resolveDecorationLayout(chrome.state.decorationLayout ?? null, placement);
  const buttons = side ? layout[side] : [...layout.left, ...layout.right];
  if (!buttons.length) return null;

  const actions = {
    minimize: chrome.minimize,
    maximize: chrome.toggleMaximize,
    close: chrome.close,
  };
  return (
    <div {...props} className={`p-window-controls ${className}`} role="group"
      aria-label={strings.group} data-window-no-drag="">
      {buttons.map(button => {
        const restored = button === 'maximize' && chrome.state.maximized;
        const label = restored ? strings.restore : strings[button];
        return (
          <button key={button} type="button" className="p-window-control" aria-label={label}
            title={chrome.native ? label : strings.unavailable}
            disabled={!chrome.native || (button === 'maximize' && chrome.state.fullscreen)}
            onClick={actions[button]}>
            <span className="p-window-icon" data-icon={restored ? 'restore' : button} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}

export interface WindowDragRegionProps extends HTMLAttributes<HTMLElement> {
  as?: 'header' | 'div';
}

/** Only noninteractive chrome starts native drag or double-click maximize. */
export function WindowDragRegion({ as: Element = 'div', className = '', onMouseDown, ...props }: WindowDragRegionProps) {
  const chrome = useWindowChrome();
  return <Element {...props} className={`p-window-drag-region ${className}`} data-window-drag-region=""
    onMouseDown={event => {
      onMouseDown?.(event);
      if (!event.defaultPrevented) chrome.drag(event);
    }} />;
}

export interface HeaderBarProps extends HTMLAttributes<HTMLElement> {
  leading?: ReactNode;
  trailing?: ReactNode;
  controlPlacement?: ControlPlacement;
  controls?: boolean;
  controlLabels?: Partial<WindowControlsLabels>;
  draggable?: boolean;
}

export function HeaderBar({
  leading, trailing, controlPlacement = 'system', controls = true, controlLabels,
  draggable = true, children, className = '', ...props
}: HeaderBarProps) {
  const cls = `p-header-bar ${className}`;
  const slots = (
    <>
      {controls && <WindowControls side="left" placement={controlPlacement} labels={controlLabels} />}
      {leading != null && <div className="p-header-leading">{leading}</div>}
      <div className="p-header-main">{children}</div>
      {trailing != null && <div className="p-header-trailing">{trailing}</div>}
      {controls && <WindowControls side="right" placement={controlPlacement} labels={controlLabels} />}
    </>
  );
  return draggable
    ? <WindowDragRegion as="header" {...props} className={cls}>{slots}</WindowDragRegion>
    : <header {...props} className={cls}>{slots}</header>;
}

export interface WindowFrameProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onError'> {
  onError?: (message: string) => void;
}

function useNativeWindowState(appWindow: AppWindow | null, report: (message: string) => void) {
  const [state, setState] = useState(floatingState);
  const refreshRef = useRef<() => void>(() => {});
  useEffect(() => {
    if (!appWindow) return;
    let disposed = false;
    let pendingFrame: number | null = null;
    let stateRequest = 0;
    let frameRevision = 0;
    let focusRevision = 0;
    let queryFailed = false;
    let nativeMode = false;
    let fallbackStarted = false;
    const listeners: (() => void)[] = [];
    const retain = (unlisten: () => void) => {
      if (disposed) unlisten();
      else listeners.push(unlisten);
    };
    const updateFrame = ({ tiled, decorationLayout, maximized, fullscreen }: FrameState) => {
      const hasMode = typeof maximized === 'boolean' && typeof fullscreen === 'boolean';
      if (hasMode && !nativeMode) {
        nativeMode = true;
        stateRequest++;
        if (pendingFrame !== null) cancelAnimationFrame(pendingFrame);
        pendingFrame = null;
      }
      setState(previous => {
        const nextMaximized = maximized ?? previous.maximized;
        const nextFullscreen = fullscreen ?? previous.fullscreen;
        return previous.tiled === tiled && previous.decorationLayout === decorationLayout
          && previous.maximized === nextMaximized && previous.fullscreen === nextFullscreen
          ? previous : { ...previous, tiled, decorationLayout, maximized: nextMaximized, fullscreen: nextFullscreen };
      });
    };
    const updateFocus = (focused: boolean) => {
      setState(previous => previous.focused === focused ? previous : { ...previous, focused });
    };
    const refresh = () => {
      if (disposed || nativeMode || pendingFrame !== null) return;
      const request = ++stateRequest;
      pendingFrame = requestAnimationFrame(() => {
        pendingFrame = null;
        void Promise.all([appWindow.isMaximized(), appWindow.isFullscreen()]).then(([maximized, fullscreen]) => {
          if (disposed || request !== stateRequest) return;
          setState(previous => previous.maximized === maximized && previous.fullscreen === fullscreen
            ? previous : { ...previous, maximized, fullscreen });
        }).catch(error => {
          if (disposed || queryFailed) return;
          queryFailed = true;
          report(`Could not read window state: ${String(error)}`);
        });
      });
    };
    refreshRef.current = refresh;
    const startFallback = () => {
      if (disposed || nativeMode || fallbackStarted) return;
      fallbackStarted = true;
      refresh();
      void appWindow.onResized(refresh).then(retain).then(refresh).catch(error => {
        if (!disposed) report(`Could not subscribe to window resize: ${String(error)}`);
      });
    };
    void appWindow.onFocusChanged(({ payload }) => {
      if (disposed) return;
      focusRevision++;
      updateFocus(payload);
    }).then(async unlisten => {
      retain(unlisten);
      if (disposed) return;
      const initialRevision = focusRevision;
      const focused = await appWindow.isFocused();
      if (!disposed && initialRevision === focusRevision) updateFocus(focused);
    }).catch(error => {
      if (!disposed) report(`Could not read window focus: ${String(error)}`);
    });
    void appWindow.listen<FrameState>('pleiades:window-state', ({ payload }) => {
      if (disposed) return;
      frameRevision++;
      updateFrame(payload);
      if (fallbackStarted) refresh();
    }).then(async unlisten => {
      retain(unlisten);
      if (disposed) return;
      // A newer GTK frame event wins over an earlier IPC snapshot.
      const initialRevision = frameRevision;
      const snapshot = await invoke<FrameState>('plugin:pleiades-desktop|frame_state');
      if (!disposed && initialRevision === frameRevision) updateFrame(snapshot);
      startFallback();
    }).catch(error => {
      if (!disposed) report(`Could not subscribe to window frame state: ${String(error)}`);
      startFallback();
    });
    return () => {
      disposed = true;
      refreshRef.current = () => {};
      if (pendingFrame !== null) cancelAnimationFrame(pendingFrame);
      for (const unlisten of listeners) unlisten();
    };
  }, [appWindow, report]);
  return { state, refreshRef };
}

/** Native operations stay bound to the current window; the frame also renders in browser previews. */
export function WindowFrame({ children, onError, className = '', ...props }: WindowFrameProps) {
  const [appWindow] = useState(() => isTauri() ? getCurrentWindow() : null);
  const [coordinator] = useState(() => new CloseCoordinator());
  const errorRef = useRef(onError);
  errorRef.current = onError;
  const report = useCallback((message: string) => { errorRef.current?.(message); }, []);
  const { state, refreshRef } = useNativeWindowState(appWindow, report);
  useLayoutEffect(() => {
    if (appWindow) return attachCloseBridge(appWindow, { coordinator, report });
  }, [appWindow, coordinator, report]);

  const perform = useCallback((action: () => Promise<void>, failure: string, refresh = false) => {
    // Call the action synchronously while Wayland still has the pointer serial.
    void action().then(() => {
      if (refresh) refreshRef.current();
    }).catch(error => report(`${failure}: ${String(error)}`));
  }, [refreshRef, report]);

  const close = useCallback(() => {
    if (appWindow) perform(() => requestNativeClose(appWindow), 'Could not close the window');
  }, [appWindow, perform]);
  const minimize = useCallback(() => {
    if (appWindow) perform(() => appWindow.minimize(), 'Could not minimize the window');
  }, [appWindow, perform]);
  const toggleMaximize = useCallback(() => {
    if (appWindow && !state.fullscreen) perform(() => appWindow.toggleMaximize(), 'Could not change window size', true);
  }, [appWindow, state.fullscreen, perform]);

  const drag = useCallback((event: MouseEvent<HTMLElement>) => {
    if (!appWindow || event.button !== 0 || state.fullscreen) return;
    // Include controls inside open shadow roots, but ignore focusable ancestors
    // outside the drag region and events that only bubbled through a React portal.
    const path = event.nativeEvent.composedPath();
    const region = path.indexOf(event.currentTarget);
    if (region < 0 || path.slice(0, region + 1).some(node =>
      node instanceof Element && node.matches(interactiveSelector))) return;
    event.preventDefault();
    if (event.detail === 2) toggleMaximize();
    else if (event.detail === 1) perform(() => appWindow.startDragging(), 'Could not move the window');
  }, [appWindow, state.fullscreen, toggleMaximize, perform]);
  const chrome = useMemo(() => ({
    native: appWindow !== null, state, close, minimize, toggleMaximize, drag,
  }), [appWindow, state, close, minimize, toggleMaximize, drag]);

  const floating = !state.tiled && !state.maximized && !state.fullscreen;
  const mode = state.fullscreen ? 'fullscreen' : state.maximized ? 'maximized' : state.tiled ? 'tiled' : 'floating';
  const resize = (event: MouseEvent<HTMLDivElement>, direction: ResizeDirection) => {
    if (!appWindow || event.button !== 0 || !floating) return;
    event.preventDefault();
    event.stopPropagation();
    perform(() => appWindow.startResizeDragging(direction), 'Could not resize the window');
  };

  return (
    <CloseContext.Provider value={coordinator}>
      <ChromeContext.Provider value={chrome}>
        <div {...props} className={`p-window-frame ${className}`} data-native={chrome.native}
          data-window-state={mode} data-window-focused={state.focused}>
          <div className="p-window-content">{children}</div>
          {appWindow && floating && resizeDirections.map(direction => (
            <div key={direction} className="p-window-resize-handle" data-direction={direction}
              aria-hidden="true" onMouseDown={event => resize(event, direction)} />
          ))}
        </div>
      </ChromeContext.Provider>
    </CloseContext.Provider>
  );
}
