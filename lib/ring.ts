// =============================================================================
// lib/ring.ts: the shapes of the Daily goals ring (pure maths)
// =============================================================================

/** A point on a circle. 0 degrees is the top; angles go clockwise. */
function pointAt(centre: number, radius: number, degrees: number): string {
  const rad = ((degrees - 90) * Math.PI) / 180;
  return `${(centre + radius * Math.cos(rad)).toFixed(2)} ${(centre + radius * Math.sin(rad)).toFixed(2)}`;
}

/**
 * One SVG arc per part: equal shares of the circle, clockwise from the top,
 * with `gap` degrees between them. Drawn as thick lines, they make a ring. O(n).
 */
export function ringArcs(parts: number, centre: number, radius: number, gap: number): string[] {
  const share = 360 / parts;
  return Array.from({ length: parts }, (_, i) => {
    const from = i * share + gap / 2;
    const to = (i + 1) * share - gap / 2;
    const large = to - from > 180 ? 1 : 0;
    return `M${pointAt(centre, radius, from)}A${radius} ${radius} 0 ${large} 1 ${pointAt(centre, radius, to)}`;
  });
}
