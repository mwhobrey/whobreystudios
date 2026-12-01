import { classifyArtworkColors } from "./colors";
import { downsampleLongEdge } from "./detail";
import { sanitizeDisplayFilename } from "./file-validation";
import type { LoadedArtwork } from "./load-artwork";

/** Longest edge processed in the browser, to keep pixel buffers bounded. */
export const MAX_PROCESS_EDGE = 1600;

export async function pixelsFromUrl(url: string): Promise<{
  data: Uint8ClampedArray;
  width: number;
  height: number;
}> {
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.decoding = "async";
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error("The image could not be read."));
    element.src = url;
  });
  const scale = Math.min(1, MAX_PROCESS_EDGE / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("This browser can't edit image pixels.");
  context.clearRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);
  const pixels = context.getImageData(0, 0, width, height);
  return { data: pixels.data, width, height };
}

export async function artworkFromPixels(
  previous: LoadedArtwork,
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
): Promise<LoadedArtwork> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser can't edit image pixels.");
  const image = new ImageData(new Uint8ClampedArray(pixels), width, height);
  context.putImageData(image, 0, 0);
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((next) => resolve(next), "image/png");
  });
  if (!blob) throw new Error("Could not save the edited image.");
  const objectUrl = URL.createObjectURL(blob);
  const classification = classifyArtworkColors(pixels, width, height);
  return {
    filename: sanitizeDisplayFilename(previous.filename),
    objectUrl,
    widthPx: width,
    heightPx: height,
    aspect: width / height,
    classification,
    layers: [],
    revoke: () => {
      URL.revokeObjectURL(objectUrl);
    },
  };
}

/** JPEG data URL small enough for sessionStorage. Returns null when it cannot fit. */
export function jpegDataUrl(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  maxChars: number,
): string | null {
  const edges = [960, 640, 480, 320];
  const qualities = [0.72, 0.5, 0.35];
  for (const edge of edges) {
    const sampled = downsampleLongEdge(pixels, width, height, edge);
    const canvas = document.createElement("canvas");
    canvas.width = sampled.width;
    canvas.height = sampled.height;
    const context = canvas.getContext("2d");
    if (!context) return null;
    const copy = new Uint8ClampedArray(sampled.data);
    context.putImageData(new ImageData(copy, sampled.width, sampled.height), 0, 0);
    for (const quality of qualities) {
      const url = canvas.toDataURL("image/jpeg", quality);
      if (url.length <= maxChars && url.startsWith("data:image/jpeg")) return url;
    }
  }
  return null;
}
