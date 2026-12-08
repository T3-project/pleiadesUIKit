import { describe, expect, it } from 'vitest';
import { virtualRange } from '../packages/ui/src/collections.js';
import { fitSplitSize } from '../packages/ui/src/layout.js';

describe('split layout', () => {
  const sizes = { preferred: 240, min: 120, max: 440, remaining: 200 };

  it('preserves the preferred size if the secondary panel has room', () => {
    expect(fitSplitSize({ available: 900, ...sizes })).toEqual({ size: 240, min: 120, max: 440 });
  });

  it('reserves exactly the measured gutter for modern and flush layouts', () => {
    expect(fitSplitSize({ available: 370, handleSize: 6, ...sizes }).size).toBe(164);
    expect(fitSplitSize({ available: 370, handleSize: 1, ...sizes }).size).toBe(169);
    expect(fitSplitSize({ available: 370, handleSize: 6.5, ...sizes })).toEqual({ size: 163, min: 120, max: 163 });
  });

  it('makes space for the secondary panel without overwriting the preferred size', () => {
    expect(fitSplitSize({ available: 370, ...sizes })).toEqual({ size: 162, min: 120, max: 162 });
    expect(fitSplitSize({ available: 280, ...sizes })).toEqual({ size: 72, min: 72, max: 72 });
    expect(fitSplitSize({ available: 200, ...sizes })).toEqual({ size: 0, min: 0, max: 0 });
    expect(fitSplitSize({ available: 1000, ...sizes }).size).toBe(240);
  });
});

describe('virtual row range', () => {
  const geometry = { rowHeight: 32, height: 96, overscan: 1 };

  it('renders only visible rows and overscan', () => {
    expect(virtualRange({ count: 50000, top: 320, ...geometry })).toEqual({ start: 9, end: 14 });
    expect(virtualRange({ count: 50000, top: 16, ...geometry })).toEqual({ start: 0, end: 5 });
  });

  it('clamps a previous scroll position when filtering produces fewer rows', () => {
    expect(virtualRange({ count: 5, top: 10000, ...geometry })).toEqual({ start: 1, end: 5 });
    expect(virtualRange({ count: 0, top: 10000, ...geometry })).toEqual({ start: 0, end: 0 });
  });
});
