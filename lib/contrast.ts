// WCAG 2 contrast ratio between two colours.
// Used by tests to prove every text-on-colour pair in theme.ts is readable (>= 4.5:1).

const HEX_PATTERN = /^#[0-9a-fA-F]{6}$/;

/** '#4E7A22' -> [78, 122, 34]. Throws on anything that isn't #RRGGBB. */
export function hexToRgb(hex: string): [number, number, number] {
  if (!HEX_PATTERN.test(hex)) {
    throw new Error(`Expected a colour like #RRGGBB, got "${hex}"`);
  }
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

/** How bright a colour looks to the eye: 0 = black, 1 = white. */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Ratio from 1 (no contrast) to 21 (black on white). Order of arguments doesn't matter. */
export function contrastRatio(foreground: string, background: string): number {
  const a = relativeLuminance(foreground);
  const b = relativeLuminance(background);
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
}
