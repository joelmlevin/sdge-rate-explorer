/**
 * Color scales pinned to fixed values.
 *
 * Export prices are very uneven: most hours are under 10 cents, while a few late-summer
 * evenings pass a dollar. A plain linear scale would paint all the common prices the same
 * color. Here the anchor values are spread evenly along the color ramp, and values between
 * two anchors are interpolated. The legend has a tick at every anchor, so it matches the
 * cells exactly, and a color means the same price in every year and rate component.
 */

export interface AnchoredScale {
  /** Increasing values, evenly spaced along the ramp. Values beyond the ends are clamped. */
  anchors: number[];
  /** Color for a position from 0 to 1, as `rgb(r, g, b)` */
  ramp: (position: number) => string;
  /** Tick label for an anchor */
  label: (anchor: number, index: number) => string;
}

export function colorOnScale({ anchors, ramp }: AnchoredScale, value: number): string {
  const last = anchors.length - 1;
  const next = anchors.findIndex((anchor) => value < anchor);
  if (next === 0) return ramp(0);
  if (next === -1) return ramp(1);
  const from = anchors[next - 1];
  return ramp((next - 1 + (value - from) / (anchors[next] - from)) / last);
}

/** CSS gradient that shows the whole ramp from left to right */
export function scaleGradient({ ramp }: AnchoredScale): string {
  const stops = Array.from({ length: 25 }, (_, i) => ramp(i / 24));
  return `linear-gradient(to right, ${stops.join(', ')})`;
}
