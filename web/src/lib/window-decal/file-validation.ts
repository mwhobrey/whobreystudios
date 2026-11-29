/**
 * Upload gate for the window decal designer.
 *
 * A file is accepted only when its declared MIME (or, if the browser omitted
 * one, its extension) agrees with magic bytes. SVG is additionally scanned
 * for active content. The designer still rasterizes SVG through an <img>
 * element and never inserts markup with innerHTML.
 */

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_PIXEL_DIMENSION = 6000;

export const ACCEPTED_IMAGE_FORMATS = ["png", "jpeg", "webp", "svg"] as const;

export type ImageFormat = (typeof ACCEPTED_IMAGE_FORMATS)[number];

export type FileValidationCode =
  | "too-large"
  | "unrecognized"
  | "mime-mismatch"
  | "extension-mismatch"
  | "svg-active"
  | "dimensions";

export type FileValidationResult =
  | { ok: true; format: ImageFormat; mime: string }
  | { ok: false; code: FileValidationCode; message: string };

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG_MAGIC = [0xff, 0xd8, 0xff];

const MIME_BY_FORMAT: Record<ImageFormat, readonly string[]> = {
  png: ["image/png"],
  jpeg: ["image/jpeg", "image/jpg", "image/pjpeg"],
  webp: ["image/webp"],
  svg: ["image/svg+xml", "image/svg"],
};

const EXTENSION_BY_FORMAT: Record<ImageFormat, readonly string[]> = {
  png: ["png"],
  jpeg: ["jpg", "jpeg"],
  webp: ["webp"],
  svg: ["svg"],
};

const CANONICAL_MIME: Record<ImageFormat, string> = {
  png: "image/png",
  jpeg: "image/jpeg",
  webp: "image/webp",
  svg: "image/svg+xml",
};

/** Browsers sometimes label a dropped file with a generic type. */
const UNSPECIFIED_MIME = new Set(["", "application/octet-stream", "binary/octet-stream"]);

const SVG_EVENT_ATTRIBUTES = [
  "onabort",
  "onactivate",
  "onbegin",
  "oncancel",
  "onclick",
  "onclose",
  "ondblclick",
  "ondrag",
  "ondragend",
  "ondragenter",
  "ondragleave",
  "ondragover",
  "ondragstart",
  "ondrop",
  "onend",
  "onended",
  "onerror",
  "onfocus",
  "onfocusin",
  "onfocusout",
  "oninput",
  "oninvalid",
  "onkeydown",
  "onkeypress",
  "onkeyup",
  "onload",
  "onloadeddata",
  "onloadedmetadata",
  "onloadstart",
  "onmousedown",
  "onmouseenter",
  "onmouseleave",
  "onmousemove",
  "onmouseout",
  "onmouseover",
  "onmouseup",
  "onpause",
  "onplay",
  "onplaying",
  "onpointerdown",
  "onpointerenter",
  "onpointerleave",
  "onpointermove",
  "onpointerout",
  "onpointerover",
  "onpointerup",
  "onrepeat",
  "onreset",
  "onresize",
  "onscroll",
  "onseeked",
  "onseeking",
  "onselect",
  "onshow",
  "onsubmit",
  "onsuspend",
  "ontoggle",
  "ontouchcancel",
  "ontouchend",
  "ontouchmove",
  "ontouchstart",
  "onunload",
  "onwaiting",
  "onwheel",
  "onzoom",
] as const;

const SVG_EVENT_PATTERN = new RegExp(
  `\\b(?:${SVG_EVENT_ATTRIBUTES.join("|")})\\s*=`,
  "i",
);

function fail(code: FileValidationCode, message: string): FileValidationResult {
  return { ok: false, code, message };
}

function startsWith(bytes: Uint8Array, signature: readonly number[], offset = 0): boolean {
  if (bytes.length < offset + signature.length) return false;
  for (let index = 0; index < signature.length; index += 1) {
    if (bytes[offset + index] !== signature[index]) return false;
  }
  return true;
}

function extensionOf(filename: string): string {
  const base = filename.split(/[/\\]/).pop() ?? "";
  const dot = base.lastIndexOf(".");
  if (dot <= 0 || dot === base.length - 1) return "";
  return base.slice(dot + 1).toLowerCase();
}

export function decodeUtf8(bytes: Uint8Array): string {
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

export function detectImageFormat(bytes: Uint8Array): ImageFormat | null {
  if (startsWith(bytes, PNG_MAGIC)) return "png";
  if (startsWith(bytes, JPEG_MAGIC)) return "jpeg";
  if (
    bytes.length >= 12 &&
    startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return "webp";
  }
  if (looksLikeSvg(bytes)) return "svg";
  return null;
}

function looksLikeSvg(bytes: Uint8Array): boolean {
  const sample = bytes.subarray(0, Math.min(bytes.length, 1024));
  for (let index = 0; index < sample.length; index += 1) {
    if (sample[index] === 0) return false;
  }
  const text = decodeUtf8(bytes.subarray(0, Math.min(bytes.length, 4096))).replace(/^\uFEFF/, "");
  const withoutComments = text.replace(/<!--[\s\S]*?-->/g, "").trimStart();
  if (withoutComments.startsWith("<svg")) return true;
  if (withoutComments.startsWith("<?xml")) return /<svg\b/i.test(text);
  return false;
}

/**
 * Reject SVG constructs that would be unsafe if the markup were ever parsed
 * as HTML. The designer does not do that — it draws the file through an
 * image element — and this scan keeps active content out anyway.
 */
export function svgHasActiveContent(svg: string): boolean {
  if (svg.includes("\0")) return true;
  if (/<script\b/i.test(svg)) return true;
  if (/javascript\s*:/i.test(svg)) return true;
  if (SVG_EVENT_PATTERN.test(svg)) return true;
  if (/<foreignObject\b/i.test(svg)) return true;
  if (/<(?:iframe|embed|object|handler)\b/i.test(svg)) return true;
  if (/<!DOCTYPE/i.test(svg) || /<!ENTITY/i.test(svg)) return true;
  if (/data\s*:\s*text\/html/i.test(svg)) return true;
  if (/\b(?:xlink:href|href)\s*=\s*["']\s*(?!#)/i.test(svg)) return true;
  if (/url\(\s*["']?\s*(?:https?:|\/\/)/i.test(svg)) return true;
  return false;
}

function readLength(raw: string): number | null {
  const match = raw.trim().match(/^([\d.]+)\s*(px|in|cm|mm)?$/i);
  if (!match) return null;
  const value = Number(match[1]);
  if (!Number.isFinite(value) || value <= 0) return null;
  const unit = (match[2] ?? "px").toLowerCase();
  if (unit === "in") return value * 96;
  if (unit === "cm") return (value / 2.54) * 96;
  if (unit === "mm") return (value / 25.4) * 96;
  return value;
}

function attributeValue(source: string, name: string): string | null {
  // Require whitespace (or the start of the tag body) so `stroke-width` is
  // not read as `width`.
  const match = source.match(
    new RegExp(`(?:^|[\\s])${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i"),
  );
  if (!match) return null;
  return match[1] ?? match[2] ?? null;
}

/** Width/height or viewBox, in CSS pixels. Null when the file doesn't say. */
export function readSvgDeclaredSize(svg: string): { width: number; height: number } | null {
  const tag = svg.match(/<svg\b([^>]*)>/i);
  if (!tag) return null;
  const attrs = tag[1] ?? "";
  const width = readLength(attributeValue(attrs, "width") ?? "");
  const height = readLength(attributeValue(attrs, "height") ?? "");
  if (width && height) return { width, height };
  const viewBox = attributeValue(attrs, "viewBox");
  if (!viewBox) return null;
  const parts = viewBox
    .trim()
    .split(/[\s,]+/)
    .map((part) => Number(part));
  if (parts.length !== 4) return null;
  const boxWidth = parts[2];
  const boxHeight = parts[3];
  if (!boxWidth || !boxHeight || boxWidth <= 0 || boxHeight <= 0) return null;
  if (!Number.isFinite(boxWidth) || !Number.isFinite(boxHeight)) return null;
  return { width: boxWidth, height: boxHeight };
}

export function validatePixelDimensions(
  width: number,
  height: number,
): { ok: true } | { ok: false; code: "dimensions"; message: string } {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) {
    return fail(
      "dimensions",
      "This image has no usable pixel dimensions. Export a PNG, JPG, WebP, or SVG with a viewBox.",
    ) as { ok: false; code: "dimensions"; message: string };
  }
  if (width > MAX_PIXEL_DIMENSION || height > MAX_PIXEL_DIMENSION) {
    return {
      ok: false,
      code: "dimensions",
      message: `This image is ${Math.round(width)}×${Math.round(height)} pixels. The maximum is ${MAX_PIXEL_DIMENSION}×${MAX_PIXEL_DIMENSION}.`,
    };
  }
  return { ok: true };
}

export function validateDecalFile(input: {
  byteLength: number;
  mime: string;
  filename: string;
  bytes: Uint8Array;
}): FileValidationResult {
  if (input.byteLength > MAX_FILE_BYTES || input.bytes.byteLength > MAX_FILE_BYTES) {
    return fail("too-large", "File is larger than 10 MB.");
  }
  if (input.bytes.byteLength === 0) {
    return fail("unrecognized", "The file is empty. Upload a PNG, JPG, WebP, or SVG.");
  }

  const format = detectImageFormat(input.bytes);
  if (!format) {
    return fail(
      "unrecognized",
      "That file isn't a PNG, JPG, WebP, or SVG. The contents don't match a supported image type.",
    );
  }

  const declared = input.mime.trim().toLowerCase();
  if (!UNSPECIFIED_MIME.has(declared)) {
    if (!MIME_BY_FORMAT[format].includes(declared)) {
      return fail(
        "mime-mismatch",
        "The file contents don't match its type. Upload a PNG, JPG, WebP, or SVG.",
      );
    }
  } else {
    const extension = extensionOf(input.filename);
    if (!EXTENSION_BY_FORMAT[format].includes(extension)) {
      return fail(
        "extension-mismatch",
        "The file extension doesn't match its contents. Use a .png, .jpg, .webp, or .svg file.",
      );
    }
  }

  if (format === "svg") {
    const text = decodeUtf8(input.bytes);
    if (svgHasActiveContent(text)) {
      return fail(
        "svg-active",
        "This SVG includes scripts, event handlers, or external links. Export paths and fills only, or upload a PNG.",
      );
    }
    const declaredSize = readSvgDeclaredSize(text);
    if (declaredSize) {
      const dimensions = validatePixelDimensions(declaredSize.width, declaredSize.height);
      if (!dimensions.ok) return dimensions;
    }
  }

  return { ok: true, format, mime: CANONICAL_MIME[format] };
}

export function sanitizeDisplayFilename(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? "";
  const cleaned = base.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 180);
  return cleaned || "artwork";
}
