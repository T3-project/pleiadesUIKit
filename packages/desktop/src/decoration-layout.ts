const windowButtons = ['minimize', 'maximize', 'close'] as const;
type WindowButton = typeof windowButtons[number];
export type ControlPlacement = 'system' | 'left' | 'right';

interface DecorationLayout {
  left: WindowButton[];
  right: WindowButton[];
}

/** GTK lists the buttons at each end of the titlebar in display order. */
export function resolveDecorationLayout(
  preference: string | null,
  placement: ControlPlacement = 'system',
): DecorationLayout {
  const [left = '', right = ''] = (preference ?? ':close').split(':', 2);
  const seen = new Set<WindowButton>();
  const readSide = (side: string) => {
    const buttons: WindowButton[] = [];
    for (const entry of side.split(',')) {
      const button = windowButtons.find(value => value === entry.trim());
      if (button && !seen.has(button)) {
        seen.add(button);
        buttons.push(button);
      }
    }
    return buttons;
  };
  const layout = { left: readSide(left), right: readSide(right) };
  if (placement === 'system') return layout;
  return {
    left: placement === 'left' ? [...layout.left, ...layout.right] : [],
    right: placement === 'right' ? [...layout.left, ...layout.right] : [],
  };
}
