export { tokens } from './generated.js';

export type ColorScheme = 'light' | 'dark';
export type ColorMode = ColorScheme | 'system';
export type ThemePalette = 'default' | 'modern' | 'pleiades';
export type Density = 'compact' | 'comfortable';

function linearChannel(channel: number) {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function rgb(hex: string) {
  return [1, 3, 5].map(offset => Number.parseInt(hex.slice(offset, offset + 2), 16));
}

export function contrastRatio(first: string, second: string) {
  const luminance = (hex: string) => {
    const [red, green, blue] = rgb(hex).map(linearChannel);
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };
  const a = luminance(first) + 0.05;
  const b = luminance(second) + 0.05;
  return Math.max(a, b) / Math.min(a, b);
}

/** Move a custom accent toward a known contrasting endpoint. */
export function readableAccent(accent: string, background: string, endpoint: string, ratio = 4.5) {
  if (contrastRatio(accent, background) >= ratio) return accent;
  const start = rgb(accent);
  const end = rgb(endpoint);
  for (let step = 1; step <= 20; step++) {
    const color = '#' + start.map((channel, index) => {
      const blended = Math.round(channel + (end[index] - channel) * step / 20);
      return blended.toString(16).padStart(2, '0');
    }).join('');
    if (contrastRatio(color, background) >= ratio) return color;
  }
  return endpoint;
}
