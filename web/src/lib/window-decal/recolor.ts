import type { Rgb } from "./background-key";

/** Alpha at or below this becomes fully transparent so the silhouette is clean. */
export const RECOLOR_ALPHA_THRESHOLD = 16;

/**
 * Paint every sufficiently opaque pixel with one vinyl color.
 * Transparent pixels stay transparent. Alpha above the threshold is kept.
 */
export function recolorToVinyl(
  source: Uint8ClampedArray,
  color: Rgb,
  alphaThreshold = RECOLOR_ALPHA_THRESHOLD,
): Uint8ClampedArray {
  const data = new Uint8ClampedArray(source);
  const cutoff = Number.isFinite(alphaThreshold) ? Math.max(0, Math.min(255, alphaThreshold)) : RECOLOR_ALPHA_THRESHOLD;
  const r = color.r & 255;
  const g = color.g & 255;
  const b = color.b & 255;
  for (let index = 0; index < data.length; index += 4) {
    const alpha = data[index + 3]!;
    if (alpha <= cutoff) {
      data[index] = 0;
      data[index + 1] = 0;
      data[index + 2] = 0;
      data[index + 3] = 0;
      continue;
    }
    data[index] = r;
    data[index + 1] = g;
    data[index + 2] = b;
  }
  return data;
}
