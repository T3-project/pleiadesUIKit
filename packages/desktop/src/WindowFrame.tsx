import {
  createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState,
  type HTMLAttributes, type MouseEvent, type ReactNode,
} from 'react';
import { invoke, isTauri } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { attachCloseBridge, CloseContext, CloseCoordinator, requestNativeClose } from './close.js';

type AppWindow = ReturnType<typeof getCurrentWindow>;
type ResizeDirection = Parameters<AppWindow['startResizeDragging']>[0];

interface WindowState {
  tiled: boolean;
  maximized: boolean;
  fullscreen: boolean;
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
const floatingState: WindowState = { tiled: false, maximized: false, fullscreen: false };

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
}

export function WindowControls({ labels, className = '', ...props }: WindowControlsProps) {
  const chrome = useWindowChrome();
  const strings = { ...defaultLabels, ...labels };
  const maximizeLabel = chrome.state.maximized ? strings.restore : strings.maximize;
  return (
    <div {...props} className={`p-window-controls ${className}`} role="group" aria-label={strings.group} data-window-no-drag="">
      <button type="button" className="p-window-control" aria-label={strings.minimize}
        title={chrome.native ? strings.minimize : strings.unavailable}
        disabled={!chrome.native} onClick={chrome.minimize}>
        <span className="p-window-icon" data-icon="minimize" aria-hidden="true" />
      </button>
      <button type="button" className="p-window-control" aria-label={maximizeLabel}
        title={chrome.native ? maximizeLabel : strings.unavailable}
        disabled={!chrome.native || chrome.state.fullscreen} onClick={chrome.toggleMaximize}>
        <span className="p-window-icon" data-icon={chrome.state.maximized ? 'restore' : 'maximize'} aria-hidden="true" />
      </button>
      <button type="button" className="p-window-control" data-close="" aria-label={strings.close}
        title={chrome.native ? strings.close : strings.unavailable}
        disabled={!chrome.native} onClick={chrome.close}>
        <span className="p-window-icon" data-icon="close" aria-hidden="true" />
      </button>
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
  controlPlacement?: 'left' | 'right';
  controls?: boolean;
  controlLabels?: Partial<WindowControlsLabels>;
  draggable?: boolean;
}

export function HeaderBar({
  leading, trailing, controlPlacement = 'right', controls = true, controlLabels,
  draggable = true, children, className = '', ...props
}: HeaderBarProps) {
  const buttons = controls && <WindowControls labels={controlLabels} />;
  const cls = `p-header-bar ${className}`;
  const slots = (
    <>
      {controlPlacement === 'left' && buttons}
      {leading != null && <div className="p-header-leading">{leading}</div>}
      <div className="p-header-main">{children}</div>
      {trailing != null && <div className="p-header-trailing">{trailing}</div>}
      {controlPlacement === 'right' && buttons}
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
    let tileRevision = 0;
    let queryFailed = false;
    const listeners: (() => void)[] = [];
    const retain = (unlisten: () => void) => {
      if (disposed) unlisten();
      else listeners.push(unlisten);
    };
    const updateTiled = (tiled: boolean) => {
      setState(previous => previous.tiled === tiled ? previous : { ...previous, tiled });
    };
    const refresh = () => {
      if (disposed || pendingFrame !== null) return;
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
    refresh();
    void appWindow.onResized(refresh).then(retain).then(refresh).catch(error => {
      if (!disposed) report(`Could not subscribe to window resize: ${String(error)}`);
    });
    void appWindow.listen<Pick<WindowState, 'tiled'>>('pleiades:window-state', ({ payload }) => {
      if (disposed) return;
      tileRevision++;
      updateTiled(payload.tiled);
      refresh();
    }).then(async unlisten => {
      retain(unlisten);
      if (disposed) return;
      // A newer tile/untile event wins over an earlier IPC snapshot.
      const initialRevision = tileRevision;
      const snapshot = await invoke<Pick<WindowState, 'tiled'>>('plugin:pleiades-desktop|frame_state');
      if (!disposed && initialRevision === tileRevision) updateTiled(snapshot.tiled);
    }).catch(error => {
      if (!disposed) report(`Could not subscribe to window frame state: ${String(error)}`);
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
    if (event.target instanceof Element && event.target.closest(interactiveSelector)) return;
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
        <div {...props} className={`p-window-frame ${className}`} data-native={chrome.native} data-window-state={mode}>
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
