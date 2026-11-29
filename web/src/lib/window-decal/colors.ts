/**
 * Client-side color classification for decal artwork.
 *
 * Transparent pixels are ignored. Remaining pixels are quantized, then
 * nearby buckets are merged so anti-aliasing and compression noise do not
 * look like extra inks. Tuning lives in `COLOR_ANALYSIS`.
 *
 * Routing of the result is NOT decided here. Call `routeProduction()`.
 */

export const COLOR_ANALYSIS = {
  /** Alpha below this (0–255) is treated as transparent and ignored. */
  alphaCutoff: 16,
  /** Channel snap used before clustering. 16 absorbs mild JPEG noise. */
  quantizeStep: 16,
  /** Euclidean RGB distance that merges two quantized buckets. */
  mergeDistance: 44,
  /**
   * A cluster smaller than this share of opaque pixels is dropped,
   * unless it is the only cluster.
   */
  minShare: 0.012,
  /**
   * A small cluster within `haloDistance` of a larger one is treated as
   * an anti-aliased edge and folded into that color.
   */
  haloShare: 0.06,
  haloDistance: 96,
  /** If every remaining cluster is this close to the largest, call it one color. */
  singleColorDistance: 40,
  /** How far a pixel may sit from an ink and still belong to its separation layer. */
  separationDistance: 80,
  /** Cap on downloaded separation previews for a noisy image. */
  maxSeparationLayers: 8,
} as const;

export type DominantColor = {
  r: number;
  g: number;
  b: number;
  hex: string;
  pixelCount: number;
  /** Share of opaque pixels, 0–1. */
  share: number;
};

export type ColorClassification = {
  kind: "single" | "multi" | "empty";
  dominantColors: DominantColor[];
  opaquePixelCount: number;
};

type Bucket = {
  r: number;
  g: number;
  b: number;
  count: number;
};

export function rgbDistance(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number,
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

export function quantizeChannel(value: number, step: number): number {
  const snapped = Math.round(value / step) * step;
  if (snapped < 0) return 0;
  if (snapped > 255) return 255;
  return snapped;
}

export function rgbToHex(r: number, g: number, b: number): string {
  const channel = (value: number) =>
    Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, "0");
  return `#${channel(r)}${channel(g)}${channel(b)}`;
}

function emptyClassification(): ColorClassification {
  return { kind: "empty", dominantColors: [], opaquePixelCount: 0 };
}

function absorb(into: Bucket, extra: Bucket) {
  const count = into.count + extra.count;
  into.r = Math.round((into.r * into.count + extra.r * extra.count) / count);
  into.g = Math.round((into.g * into.count + extra.g * extra.count) / count);
  into.b = Math.round((into.b * into.count + extra.b * extra.count) / count);
  into.count = count;
}

function foldHalos(clusters: Bucket[], opaque: number): Bucket[] {
  const sorted = [...clusters].sort((a, b) => b.count - a.count);
  const kept: Bucket[] = [];
  for (const cluster of sorted) {
    const share = cluster.count / opaque;
    if (kept.length > 0 && share < COLOR_ANALYSIS.haloShare) {
      let nearest = kept[0]!;
      let nearestDistance = rgbDistance(cluster.r, cluster.g, cluster.b, nearest.r, nearest.g, nearest.b);
      for (const candidate of kept) {
        const distance = rgbDistance(cluster.r, cluster.g, cluster.b, candidate.r, candidate.g, candidate.b);
        if (distance < nearestDistance) {
          nearest = candidate;
          nearestDistance = distance;
        }
      }
      if (nearestDistance <= COLOR_ANALYSIS.haloDistance) {
        absorb(nearest, cluster);
        continue;
      }
    }
    kept.push({ ...cluster });
  }
  return kept;
}

function dropDust(clusters: Bucket[], opaque: number): Bucket[] {
  const sorted = [...clusters].sort((a, b) => b.count - a.count);
  return sorted.filter((cluster, index) => index === 0 || cluster.count / opaque >= COLOR_ANALYSIS.minShare);
}

function toDominant(bucket: Bucket, opaque: number): DominantColor {
  return {
    r: bucket.r,
    g: bucket.g,
    b: bucket.b,
    hex: rgbToHex(bucket.r, bucket.g, bucket.b),
    pixelCount: bucket.count,
    share: bucket.count / opaque,
  };
}

/**
 * Classify an RGBA buffer. `data` is tightly packed (4 bytes per pixel).
 * The caller may downsample first; this function does not scale.
 */
export function classifyArtworkColors(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): ColorClassification {
  if (width <= 0 || height <= 0 || data.length < width * height * 4) return emptyClassification();

  const histogram = new Map<string, Bucket>();
  const pixelCount = width * height;
  let opaque = 0;

  for (let index = 0; index < pixelCount; index += 1) {
    const offset = index * 4;
    const alpha = data[offset + 3] ?? 0;
    if (alpha < COLOR_ANALYSIS.alphaCutoff) continue;
    opaque += 1;
    const r = quantizeChannel(data[offset] ?? 0, COLOR_ANALYSIS.quantizeStep);
    const g = quantizeChannel(data[offset + 1] ?? 0, COLOR_ANALYSIS.quantizeStep);
    const b = quantizeChannel(data[offset + 2] ?? 0, COLOR_ANALYSIS.quantizeStep);
    const key = `${r},${g},${b}`;
    const existing = histogram.get(key);
    if (existing) existing.count += 1;
    else histogram.set(key, { r, g, b, count: 1 });
  }

  if (opaque === 0) return emptyClassification();

  const buckets = [...histogram.values()].sort((a, b) => b.count - a.count);
  const merged: Bucket[] = [];
  for (const bucket of buckets) {
    let nearest: Bucket | null = null;
    let nearestDistance = Infinity;
    for (const cluster of merged) {
      const distance = rgbDistance(bucket.r, bucket.g, bucket.b, cluster.r, cluster.g, cluster.b);
      if (distance < nearestDistance) {
        nearest = cluster;
        nearestDistance = distance;
      }
    }
    if (nearest && nearestDistance <= COLOR_ANALYSIS.mergeDistance) absorb(nearest, bucket);
    else merged.push({ ...bucket });
  }

  const kept = dropDust(foldHalos(merged, opaque), opaque).sort((a, b) => b.count - a.count);
  if (kept.length === 0) return emptyClassification();

  const primary = kept[0]!;
  const closeEnough = kept.every(
    (cluster) =>
      rgbDistance(cluster.r, cluster.g, cluster.b, primary.r, primary.g, primary.b) <=
      COLOR_ANALYSIS.singleColorDistance,
  );

  if (kept.length === 1 || closeEnough) {
    const combined = { ...primary };
    if (closeEnough) {
      for (const extra of kept.slice(1)) absorb(combined, extra);
    }
    return {
      kind: "single",
      opaquePixelCount: opaque,
      dominantColors: [toDominant(combined, opaque)],
    };
  }

  return {
    kind: "multi",
    opaquePixelCount: opaque,
    dominantColors: kept.map((cluster) => toDominant(cluster, opaque)),
  };
}

/**
 * Build an RGBA buffer for one ink. Pixels nearer another dominant color,
 * farther than the separation tolerance, or below the alpha cutoff become
 * transparent. Kept pixels stay opaque so the preview reads as a layer.
 */
export function colorSeparationMask(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  target: { r: number; g: number; b: number },
  others: ReadonlyArray<{ r: number; g: number; b: number }>,
  options?: { alphaCutoff?: number; maxDistance?: number },
): Uint8ClampedArray {
  const alphaCutoff = options?.alphaCutoff ?? COLOR_ANALYSIS.alphaCutoff;
  const maxDistance = options?.maxDistance ?? COLOR_ANALYSIS.separationDistance;
  const out = new Uint8ClampedArray(data.length);
  const pixelCount = Math.min(width * height, Math.floor(data.length / 4));

  for (let index = 0; index < pixelCount; index += 1) {
    const offset = index * 4;
    const r = data[offset] ?? 0;
    const g = data[offset + 1] ?? 0;
    const b = data[offset + 2] ?? 0;
    const alpha = data[offset + 3] ?? 0;
    if (alpha < alphaCutoff) continue;
    const toTarget = rgbDistance(r, g, b, target.r, target.g, target.b);
    if (toTarget > maxDistance) continue;
    let nearerOther = false;
    for (const other of others) {
      if (rgbDistance(r, g, b, other.r, other.g, other.b) < toTarget) {
        nearerOther = true;
        break;
      }
    }
    if (nearerOther) continue;
    out[offset] = r;
    out[offset + 1] = g;
    out[offset + 2] = b;
    out[offset + 3] = 255;
  }

  return out;
}
