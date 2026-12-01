/**
 * Client-side "too detailed for cut vinyl" check.
 *
 * The caller downscales to DETAIL_SAMPLE_EDGE first (the upload path uses the
 * 1600 px raster cap, then this sample). Opaque pixels are alpha above
 * DETAIL_OPAQUE_ALPHA.
 *
 * Three signals, any one of which flags the image:
 * 1. Significant colors. Each opaque pixel is quantized to 5 bits per channel.
 *    Buckets under DETAIL_MIN_BUCKET_SHARE of the opaque pixels are ignored.
 *    More than DETAIL_MAX_SIGNIFICANT_COLORS remaining buckets means the art
 *    is not a flat logo.
 * 2. Smooth-tone ratio. Among neighboring opaque pairs (right and down), the
 *    share whose max channel difference is between 1 and DETAIL_SMOOTH_MAX_DELTA.
 *    A flat logo is almost all zeros or hard edges. A gradient is mostly small
 *    steps. At or above DETAIL_SMOOTH_RATIO flags it.
 * 3. Edge density, for photos that are noisy rather than smooth. The share of
 *    those pairs whose max channel difference is at least DETAIL_EDGE_MIN_DELTA,
 *    and only when the raw 5-bit bucket count is at least DETAIL_EDGE_MIN_BUCKETS.
 *    The 0.5% color filter would otherwise hide a noisy photo whose buckets are
 *    each too small to count.
 */

export const DETAIL_SAMPLE_EDGE = 256;
export const DETAIL_OPAQUE_ALPHA = 16;
export const DETAIL_QUANT_SHIFT = 3;
export const DETAIL_MIN_BUCKET_SHARE = 0.005;
export const DETAIL_MAX_SIGNIFICANT_COLORS = 12;
export const DETAIL_SMOOTH_MAX_DELTA = 18;
export const DETAIL_SMOOTH_RATIO = 0.35;
export const DETAIL_EDGE_MIN_DELTA = 48;
export const DETAIL_EDGE_RATIO = 0.45;
export const DETAIL_EDGE_MIN_BUCKETS = 64;

export type DetailAssessment = {
  tooDetailed: boolean;
  significantColors: number;
  rawBuckets: number;
  smoothRatio: number;
  edgeRatio: number;
  opaquePixels: number;
};

export function downsampleLongEdge(
  source: Uint8ClampedArray,
  width: number,
  height: number,
  longEdge = DETAIL_SAMPLE_EDGE,
): { data: Uint8ClampedArray; width: number; height: number } {
  const safeWidth = Math.max(1, Math.floor(width));
  const safeHeight = Math.max(1, Math.floor(height));
  const edge = Math.max(1, Math.floor(longEdge));
  const longest = Math.max(safeWidth, safeHeight);
  if (longest <= edge) {
    return { data: source, width: safeWidth, height: safeHeight };
  }
  const scale = edge / longest;
  const nextWidth = Math.max(1, Math.round(safeWidth * scale));
  const nextHeight = Math.max(1, Math.round(safeHeight * scale));
  const data = new Uint8ClampedArray(nextWidth * nextHeight * 4);
  for (let y = 0; y < nextHeight; y += 1) {
    const sourceY = Math.min(safeHeight - 1, Math.floor((y * safeHeight) / nextHeight));
    for (let x = 0; x < nextWidth; x += 1) {
      const sourceX = Math.min(safeWidth - 1, Math.floor((x * safeWidth) / nextWidth));
      const from = (sourceY * safeWidth + sourceX) * 4;
      const to = (y * nextWidth + x) * 4;
      data[to] = source[from] ?? 0;
      data[to + 1] = source[from + 1] ?? 0;
      data[to + 2] = source[from + 2] ?? 0;
      data[to + 3] = source[from + 3] ?? 0;
    }
  }
  return { data, width: nextWidth, height: nextHeight };
}

function bucketKey(data: Uint8ClampedArray, index: number): number {
  const r = (data[index] ?? 0) >> DETAIL_QUANT_SHIFT;
  const g = (data[index + 1] ?? 0) >> DETAIL_QUANT_SHIFT;
  const b = (data[index + 2] ?? 0) >> DETAIL_QUANT_SHIFT;
  return (r << 10) | (g << 5) | b;
}

function channelDelta(data: Uint8ClampedArray, a: number, b: number): number {
  const dr = Math.abs((data[a] ?? 0) - (data[b] ?? 0));
  const dg = Math.abs((data[a + 1] ?? 0) - (data[b + 1] ?? 0));
  const db = Math.abs((data[a + 2] ?? 0) - (data[b + 2] ?? 0));
  return Math.max(dr, dg, db);
}

export function assessDecalDetail(
  source: Uint8ClampedArray,
  width: number,
  height: number,
): DetailAssessment {
  const safeWidth = Math.max(0, Math.floor(width));
  const safeHeight = Math.max(0, Math.floor(height));
  const counts = new Uint32Array(1 << (DETAIL_QUANT_SHIFT * 5));
  let opaquePixels = 0;

  for (let y = 0; y < safeHeight; y += 1) {
    for (let x = 0; x < safeWidth; x += 1) {
      const index = (y * safeWidth + x) * 4;
      if ((source[index + 3] ?? 0) <= DETAIL_OPAQUE_ALPHA) continue;
      opaquePixels += 1;
      const key = bucketKey(source, index);
      counts[key] = (counts[key] ?? 0) + 1;
    }
  }

  let rawBuckets = 0;
  let significantColors = 0;
  const minimum = opaquePixels * DETAIL_MIN_BUCKET_SHARE;
  for (let key = 0; key < counts.length; key += 1) {
    const count = counts[key] ?? 0;
    if (count === 0) continue;
    rawBuckets += 1;
    if (count >= minimum) significantColors += 1;
  }

  let pairs = 0;
  let smoothPairs = 0;
  let edgePairs = 0;
  const consider = (a: number, b: number) => {
    if ((source[a + 3] ?? 0) <= DETAIL_OPAQUE_ALPHA) return;
    if ((source[b + 3] ?? 0) <= DETAIL_OPAQUE_ALPHA) return;
    pairs += 1;
    const delta = channelDelta(source, a, b);
    if (delta > 0 && delta <= DETAIL_SMOOTH_MAX_DELTA) smoothPairs += 1;
    if (delta >= DETAIL_EDGE_MIN_DELTA) edgePairs += 1;
  };

  for (let y = 0; y < safeHeight; y += 1) {
    for (let x = 0; x < safeWidth; x += 1) {
      const index = (y * safeWidth + x) * 4;
      if (x + 1 < safeWidth) consider(index, index + 4);
      if (y + 1 < safeHeight) consider(index, index + safeWidth * 4);
    }
  }

  const smoothRatio = pairs === 0 ? 0 : smoothPairs / pairs;
  const edgeRatio = pairs === 0 ? 0 : edgePairs / pairs;
  const tooDetailed =
    significantColors > DETAIL_MAX_SIGNIFICANT_COLORS ||
    smoothRatio >= DETAIL_SMOOTH_RATIO ||
    (edgeRatio >= DETAIL_EDGE_RATIO && rawBuckets >= DETAIL_EDGE_MIN_BUCKETS);

  return {
    tooDetailed,
    significantColors,
    rawBuckets,
    smoothRatio,
    edgeRatio,
    opaquePixels,
  };
}
