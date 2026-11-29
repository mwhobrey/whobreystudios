import {
  COLOR_ANALYSIS,
  classifyArtworkColors,
  colorSeparationMask,
  type ColorClassification,
  type DominantColor,
} from "./colors";
import {
  MAX_FILE_BYTES,
  sanitizeDisplayFilename,
  validateDecalFile,
  validatePixelDimensions,
} from "./file-validation";

export type ColorLayer = {
  hex: string;
  share: number;
  objectUrl: string;
};

export type LoadedArtwork = {
  filename: string;
  objectUrl: string;
  widthPx: number;
  heightPx: number;
  aspect: number;
  classification: ColorClassification;
  layers: ColorLayer[];
  /** Revoke the artwork URL and every separation-layer URL. */
  revoke: () => void;
};

export type LoadArtworkResult =
  | { ok: true; artwork: LoadedArtwork }
  | { ok: false; message: string };

const ANALYSIS_EDGE = 256;
const LAYER_EDGE = 1200;

function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("This file could not be read as an image."));
    image.src = url;
  });
}

function drawScaled(
  image: HTMLImageElement,
  maxEdge: number,
): { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D; width: number; height: number } | null {
  const sourceWidth = image.naturalWidth;
  const sourceHeight = image.naturalHeight;
  if (sourceWidth < 1 || sourceHeight < 1) return null;
  const scale = Math.min(1, maxEdge / Math.max(sourceWidth, sourceHeight));
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.clearRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);
  return { canvas, context, width, height };
}

async function renderLayers(
  image: HTMLImageElement,
  colors: readonly DominantColor[],
  urls: string[],
): Promise<ColorLayer[]> {
  const limited = colors.slice(0, COLOR_ANALYSIS.maxSeparationLayers);
  if (limited.length === 0) return [];
  const drawn = drawScaled(image, LAYER_EDGE);
  if (!drawn) return [];
  const source = drawn.context.getImageData(0, 0, drawn.width, drawn.height);
  const layers: ColorLayer[] = [];

  for (const color of limited) {
    const others = limited.filter((entry) => entry.hex !== color.hex);
    const masked = colorSeparationMask(source.data, drawn.width, drawn.height, color, others);
    const canvas = document.createElement("canvas");
    canvas.width = drawn.width;
    canvas.height = drawn.height;
    const context = canvas.getContext("2d");
    if (!context) continue;
    const pixels = new Uint8ClampedArray(new ArrayBuffer(drawn.width * drawn.height * 4));
    pixels.set(masked.subarray(0, pixels.length));
    context.putImageData(new ImageData(pixels, drawn.width, drawn.height), 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((next) => resolve(next), "image/png");
    });
    if (!blob) continue;
    const objectUrl = URL.createObjectURL(blob);
    urls.push(objectUrl);
    layers.push({ hex: color.hex, share: color.share, objectUrl });
  }

  return layers;
}

/**
 * Read a local file, validate it, and rasterize it in the browser.
 * SVG is drawn through an HTMLImageElement (the browser parses it as an
 * image). Markup is never inserted into the DOM.
 */
export async function loadArtworkFromFile(file: File): Promise<LoadArtworkResult> {
  const urls: string[] = [];
  const revoke = () => {
    for (const url of urls) URL.revokeObjectURL(url);
    urls.length = 0;
  };

  try {
    if (file.size > MAX_FILE_BYTES) {
      return { ok: false, message: "File is larger than 10 MB." };
    }

    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const validated = validateDecalFile({
      byteLength: file.size,
      mime: file.type,
      filename: file.name,
      bytes,
    });
    if (!validated.ok) return { ok: false, message: validated.message };

    const objectUrl = URL.createObjectURL(new Blob([buffer], { type: validated.mime }));
    urls.push(objectUrl);

    const image = await loadImageElement(objectUrl);
    const dimensions = validatePixelDimensions(image.naturalWidth, image.naturalHeight);
    if (!dimensions.ok) {
      revoke();
      return { ok: false, message: dimensions.message };
    }

    const sampled = drawScaled(image, ANALYSIS_EDGE);
    if (!sampled) {
      revoke();
      return { ok: false, message: "This browser can't read the image pixels." };
    }
    const pixels = sampled.context.getImageData(0, 0, sampled.width, sampled.height);
    const classification = classifyArtworkColors(pixels.data, sampled.width, sampled.height);
    const layers =
      classification.kind === "multi"
        ? await renderLayers(image, classification.dominantColors, urls)
        : [];

    return {
      ok: true,
      artwork: {
        filename: sanitizeDisplayFilename(file.name),
        objectUrl,
        widthPx: image.naturalWidth,
        heightPx: image.naturalHeight,
        aspect: image.naturalWidth / image.naturalHeight,
        classification,
        layers,
        revoke,
      },
    };
  } catch (error) {
    revoke();
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Could not read that file.",
    };
  }
}
