import { describe, expect, it, vi } from 'vitest';
import { CloseCoordinator } from './close.js';
import { AppZoomController, normalizeZoom, stepZoom } from './zoom.js';
import { zoomShortcut } from './use-app-zoom.js';

function deferred() {
  let release!: () => void;
  const promise = new Promise<void>(resolve => { release = resolve; });
  return { promise, release };
}

describe('application zoom', () => {
  it('snaps to the nearest supported level and clamps at both ends', () => {
    expect(normalizeZoom(Number.NaN)).toBe(1);
    expect(normalizeZoom('1.25')).toBe(1);
    expect(normalizeZoom(1.2)).toBe(1.25);
    expect(stepZoom(0.75, -1)).toBe(0.75);
    expect(stepZoom(1.5, 1)).toBe(1.5);
  });

  it('leaves composition, prevented events and modified shortcuts alone', () => {
    const event = { key: '=', code: 'Equal', ctrlKey: true } as KeyboardEvent;
    expect(zoomShortcut(event, 1)).toBe(1.1);
    expect(zoomShortcut({ ...event, key: '0', code: 'Digit0' }, 1.5)).toBe(1);
    for (const ignored of [{ keyCode: 229 }, { isComposing: true }, { altKey: true }, { defaultPrevented: true }]) {
      expect(zoomShortcut({ ...event, ...ignored }, 1)).toBeUndefined();
    }
  });

  it('serializes requests, coalesces intermediate targets and preserves successful zoom on failure', async () => {
    const first = deferred();
    const settled = deferred();
    const apply = vi.fn(async (level: number) => {
      if (level === 1.1) await first.promise;
      else if (level === 0.8) throw new Error('renderer unavailable');
    });
    const applied = vi.fn();
    const error = vi.fn();
    const controller = new AppZoomController(apply, applied, error, settled.release);
    controller.request(1.1);
    controller.request(1.25);
    controller.request(1.5);
    expect(apply.mock.calls).toEqual([[1.1]]);
    first.release();
    await settled.promise;
    expect(apply.mock.calls).toEqual([[1.1], [1.5]]);
    expect(applied.mock.calls).toEqual([[1.1], [1.5]]);
    controller.request(0.8);
    await vi.waitFor(() => expect(error).toHaveBeenCalledOnce());
    expect(controller.requested).toBe(1.5);
    expect(applied.mock.calls).toEqual([[1.1], [1.5]]);
  });
});

describe('close coordination', () => {
  it('shares in-flight guards and vetoes when a guard returns false', async () => {
    const coordinator = new CloseCoordinator();
    const gate = deferred();
    const save = vi.fn(async () => { await gate.promise; });
    const mayClose = vi.fn(() => false);
    const skipped = vi.fn();
    coordinator.register(save);
    const remove = coordinator.register(mayClose);
    coordinator.register(skipped);
    const request = coordinator.request();
    expect(coordinator.request()).toBe(request);
    expect(skipped).not.toHaveBeenCalled();
    gate.release();
    await expect(request).resolves.toBe(false);
    expect(save).toHaveBeenCalledOnce();
    expect(mayClose).toHaveBeenCalledOnce();
    expect(skipped).not.toHaveBeenCalled();
    remove();
    await expect(coordinator.request()).resolves.toBe(true);
    expect(skipped).toHaveBeenCalledOnce();
  });

  it('propagates failed save so the host can report it, then allows retries', async () => {
    const coordinator = new CloseCoordinator();
    const guard = vi.fn(() => Promise.resolve()).mockRejectedValueOnce(new Error('Disk full'));
    coordinator.register(guard);
    await expect(coordinator.request()).rejects.toThrow('Disk full');
    await expect(coordinator.request()).resolves.toBe(true);
    expect(guard).toHaveBeenCalledTimes(2);
  });
});
