import { expect, test } from 'vitest';
import { resolveDecorationLayout } from './decoration-layout.js';

test('uses a single close button when there is no system layout', () => {
  expect(resolveDecorationLayout(null)).toEqual({ left: [], right: ['close'] });
});

test('uses GTK order and visibility on each side', () => {
  expect(resolveDecorationLayout('close,minimize:menu')).toEqual({ left: ['close', 'minimize'], right: [] });
  expect(resolveDecorationLayout('maximize:menu,minimize,close')).toEqual({
    left: ['maximize'], right: ['minimize', 'close'],
  });
  expect(resolveDecorationLayout(':')).toEqual({ left: [], right: [] });
});

test('ignores unknown and repeated actions and honors an explicit placement override', () => {
  expect(resolveDecorationLayout('close:minimize,close,spacer', 'right')).toEqual({
    left: [], right: ['close', 'minimize'],
  });
});
