import { useContext, useLayoutEffect, useRef, createContext } from 'react';
import { invoke } from '@tauri-apps/api/core';
import type { Window } from '@tauri-apps/api/window';

export type BeforeClose = () => boolean | void | Promise<boolean | void>;

/** Run guards in registration order and share the decision for concurrent requests. */
export class CloseCoordinator {
  private readonly guards = new Set<BeforeClose>();
  private pending: Promise<boolean> | undefined;

  register(guard: BeforeClose): () => void {
    this.guards.add(guard);
    return () => { this.guards.delete(guard); };
  }

  request(): Promise<boolean> {
    if (this.pending) return this.pending;
    const guards = [...this.guards];
    this.pending = Promise.resolve().then(async () => {
      for (const guard of guards) {
        if (await guard() === false) return false;
      }
      return true;
    }).finally(() => { this.pending = undefined; });
    return this.pending;
  }
}

export const CloseContext = createContext<CloseCoordinator | null>(null);

export function useBeforeClose(guard: BeforeClose): void {
  const close = useContext(CloseContext);
  const latest = useRef(guard);
  useLayoutEffect(() => { latest.current = guard; }, [guard]);
  useLayoutEffect(() => {
    if (!close) throw new Error('useBeforeClose requires a WindowFrame ancestor.');
    return close.register(() => latest.current());
  }, [close]);
}

interface CloseHandler {
  coordinator: CloseCoordinator;
  report: (message: string) => void;
}

interface CloseBridge {
  handler?: CloseHandler;
  ready: Promise<void>;
  unlisten?: () => void;
}

/** Share one native listener across React effect remounts. */
const bridges = new Map<string, CloseBridge>();

export function attachCloseBridge(window: Window, handler: CloseHandler): () => void {
  let bridge = bridges.get(window.label);
  if (!bridge) {
    const connection: CloseBridge = { ready: Promise.resolve() };
    connection.ready = window.listen<{ requestId: number }>('pleiades:close-request', async ({ payload }) => {
      const current = connection.handler;
      let allow = true;
      let failure: string | undefined;
      try {
        allow = await current?.coordinator.request() ?? true;
      } catch (error) {
        allow = false;
        failure = `Could not prepare to close: ${String(error)}`;
      }
      try {
        await invoke('plugin:pleiades-desktop|close_response', { requestId: payload.requestId, allow });
      } catch (error) {
        // A response to a native timeout is harmless; surface genuine transport errors.
        connection.handler?.report(`Could not send the close decision: ${String(error)}`);
      }
      if (failure) current?.report(failure);
    }).then(async unlisten => {
      connection.unlisten = unlisten;
      try {
        await invoke('plugin:pleiades-desktop|close_ready');
      } catch (error) {
        unlisten();
        throw error;
      }
    }).catch(error => {
      if (bridges.get(window.label) === connection) bridges.delete(window.label);
      throw error;
    });
    bridge = connection;
    bridges.set(window.label, bridge);
  }
  bridge.handler = handler;
  void bridge.ready.catch(error => {
    if (bridge.handler === handler) handler.report(`Could not register close guards: ${String(error)}`);
  });
  return () => {
    if (bridge.handler !== handler) return;
    bridge.handler = undefined;
    // Strict Mode replaces its probe synchronously. A genuine unmount disarms
    // native close interception before detaching the last response listener.
    queueMicrotask(() => {
      if (bridge.handler) return;
      bridge.ready = bridge.ready.then(async () => {
        if (bridge.handler) return;
        try {
          await invoke('plugin:pleiades-desktop|close_ready', { ready: false });
        } catch {
          // If disarming fails, the listener must keep answering the native gate.
          return;
        }
        if (bridge.handler) {
          await invoke('plugin:pleiades-desktop|close_ready');
        } else {
          bridge.unlisten?.();
          bridges.delete(window.label);
        }
      });
      void bridge.ready.catch(error => bridge.handler?.report(`Could not update close guards: ${String(error)}`));
    });
  };
}

export async function requestNativeClose(window: Window): Promise<void> {
  const bridge = bridges.get(window.label);
  if (!bridge) throw new Error('Window close guards are unavailable.');
  await bridge.ready;
  await window.close();
}
