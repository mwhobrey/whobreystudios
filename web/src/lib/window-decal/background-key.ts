/**
 * Corner color-key. Samples the four corners and clears pixels close to that
 * background color. No model, no network. Runs on a copied pixel buffer.
 */

export type Rgb = { r: number; g: number; b: number };

export const DEFAULT_KEY_TOLERANCE = 36;

function clampByte(value: number): number {
  if (value < 0) return 0;
  if (value > 255) return 255;
  return value | 0;
}

function colorDistance(data: Uint8ClampedArray, index: number, color: Rgb): number {
  const dr = data[index]! - color.r;
  const dg = data[index + 1]! - color.g;
  const db = data[index + 2]! - color.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function sample(data: Uint8ClampedArray, width: number, height: number, x: number, y: number): Rgb {
  const cx = Math.max(0, Math.min(width - 1, x));
  const cy = Math.max(0, Math.min(height - 1, y));
  const index = (cy * width + cx) * 4;
  return { r: data[index]!, g: data[index + 1]!, b: data[index + 2]! };
}

/** Average of the four corner pixels. Used as the background key. */
export function cornerKeyColor(data: Uint8ClampedArray, width: number, height: number): Rgb {
  const corners = [
    sample(data, width, height, 0, 0),
    sample(data, width, height, width - 1, 0),
    sample(data, width, height, 0, height - 1),
    sample(data, width, height, width - 1, height - 1),
  ];
  const total = corners.reduce(
    (sum, color) => ({ r: sum.r + color.r, g: sum.g + color.g, b: sum.b + color.b }),
    { r: 0, g: 0, b: 0 },
  );
  return {
    r: clampByte(Math.round(total.r / corners.length)),
    g: clampByte(Math.round(total.g / corners.length)),
    b: clampByte(Math.round(total.b / corners.length)),
  };
}

/**
 * Flood-fill from every edge pixel that matches the corner color, then also
 * clear interior pixels of that same color so holes in letters drop out.
 * `tolerance` is Euclidean RGB distance, 0–255.
 */
export function removeCornerBackground(
  source: Uint8ClampedArray,
  width: number,
  height: number,
  tolerance = DEFAULT_KEY_TOLERANCE,
): Uint8ClampedArray {
  const data = new Uint8ClampedArray(source);
  if (width < 1 || height < 1 || data.length < width * height * 4) return data;
  const limit = Number.isFinite(tolerance) ? Math.max(0, Math.min(255, tolerance)) : DEFAULT_KEY_TOLERANCE;
  const key = cornerKeyColor(data, width, height);
  const count = width * height;
  const clear = new Uint8Array(count);
  const queue = new Int32Array(count);
  let head = 0;
  let tail = 0;

  const matches = (pixel: number) => colorDistance(data, pixel * 4, key) <= limit;

  const push = (pixel: number) => {
    if (clear[pixel] || !matches(pixel)) return;
    clear[pixel] = 1;
    queue[tail++] = pixel;
  };

  for (let x = 0; x < width; x += 1) {
    push(x);
    push((height - 1) * width + x);
  }
  for (let y = 0; y < height; y += 1) {
    push(y * width);
    push(y * width + width - 1);
  }

  while (head < tail) {
    const pixel = queue[head++]!;
    const x = pixel % width;
    const y = (pixel - x) / width;
    if (x > 0) push(pixel - 1);
    if (x + 1 < width) push(pixel + 1);
    if (y > 0) push(pixel - width);
    if (y + 1 < height) push(pixel + width);
  }

  for (let pixel = 0; pixel < count; pixel += 1) {
    if (!clear[pixel] && matches(pixel)) clear[pixel] = 1;
  }

  for (let pixel = 0; pixel < count; pixel += 1) {
    if (!clear[pixel]) continue;
    const index = pixel * 4;
    data[index + 3] = 0;
  }
  return data;
}
