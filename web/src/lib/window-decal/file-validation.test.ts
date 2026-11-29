import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  MAX_FILE_BYTES,
  MAX_PIXEL_DIMENSION,
  detectImageFormat,
  sanitizeDisplayFilename,
  validateDecalFile,
  validatePixelDimensions,
  type FileValidationResult,
} from "./file-validation";

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00];
const JPEG = [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10];
const WEBP = [
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x00,
];

function textBytes(value: string): Uint8Array {
  return new TextEncoder().encode(value);
}

function check(bytes: number[] | Uint8Array, overrides?: Partial<{
  byteLength: number;
  mime: string;
  filename: string;
}>): FileValidationResult {
  const buffer = bytes instanceof Uint8Array ? bytes : Uint8Array.from(bytes);
  return validateDecalFile({
    byteLength: overrides?.byteLength ?? buffer.byteLength,
    mime: overrides?.mime ?? "image/png",
    filename: overrides?.filename ?? "art.png",
    bytes: buffer,
  });
}

const PLAIN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="40" viewBox="0 0 120 40">
  <rect width="120" height="40" fill="#111111" opacity="1"/>
</svg>`;

describe("file validation", () => {
  it("accepts PNG, JPEG, and WebP when MIME matches magic bytes", () => {
    const png = check(PNG, { mime: "image/png", filename: "mark.png" });
    assert.equal(png.ok, true);
    if (png.ok) assert.equal(png.format, "png");

    const jpeg = check(JPEG, { mime: "image/jpeg", filename: "mark.jpg" });
    assert.equal(jpeg.ok, true);
    if (jpeg.ok) assert.equal(jpeg.format, "jpeg");

    const webp = check(WEBP, { mime: "image/webp", filename: "mark.webp" });
    assert.equal(webp.ok, true);
    if (webp.ok) assert.equal(webp.format, "webp");

    assert.equal(detectImageFormat(Uint8Array.from(PNG)), "png");
    assert.equal(detectImageFormat(Uint8Array.from([0x00, 0x01, 0x02, 0x03])), null);
  });

  it("rejects a MIME that does not match the magic bytes", () => {
    const result = check(PNG, { mime: "image/jpeg", filename: "mark.jpg" });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.code, "mime-mismatch");
  });

  it("accepts a missing MIME when the extension matches, and rejects when it does not", () => {
    const ok = check(PNG, { mime: "", filename: "folder/mark.png" });
    assert.equal(ok.ok, true);

    const generic = check(PNG, { mime: "application/octet-stream", filename: "mark.png" });
    assert.equal(generic.ok, true);

    const wrong = check(PNG, { mime: "", filename: "mark.jpg" });
    assert.equal(wrong.ok, false);
    if (!wrong.ok) assert.equal(wrong.code, "extension-mismatch");
  });

  it("rejects files over 10 MB, empty files, and unknown bytes", () => {
    const big = check(PNG, { byteLength: MAX_FILE_BYTES + 1 });
    assert.equal(big.ok, false);
    if (!big.ok) assert.equal(big.code, "too-large");

    const empty = check([], { mime: "image/png", filename: "empty.png" });
    assert.equal(empty.ok, false);
    if (!empty.ok) assert.equal(empty.code, "unrecognized");

    const junk = check([1, 2, 3, 4, 5, 6, 7, 8], { mime: "image/png" });
    assert.equal(junk.ok, false);
    if (!junk.ok) assert.equal(junk.code, "unrecognized");
  });

  it("accepts a plain SVG and rejects active content", () => {
    const ok = check(textBytes(PLAIN_SVG), { mime: "image/svg+xml", filename: "logo.svg" });
    assert.equal(ok.ok, true);
    if (ok.ok) {
      assert.equal(ok.format, "svg");
      assert.equal(ok.mime, "image/svg+xml");
    }

    const script = check(textBytes(`<svg xmlns="http://www.w3.org/2000/svg"><ScRiPt>alert(1)</script></svg>`), {
      mime: "image/svg+xml",
      filename: "logo.svg",
    });
    assert.equal(script.ok, false);
    if (!script.ok) assert.equal(script.code, "svg-active");

    const handler = check(textBytes(`<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>`), {
      mime: "image/svg+xml",
      filename: "logo.svg",
    });
    assert.equal(handler.ok, false);
    if (!handler.ok) assert.equal(handler.code, "svg-active");

    const external = check(
      textBytes(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><image xlink:href="https://evil.example/a.png"/></svg>`),
      { mime: "image/svg+xml", filename: "logo.svg" },
    );
    assert.equal(external.ok, false);
    if (!external.ok) assert.equal(external.code, "svg-active");

    const fragment = check(
      textBytes(`<svg xmlns="http://www.w3.org/2000/svg"><use href="#mark"/></svg>`),
      { mime: "image/svg+xml", filename: "logo.svg" },
    );
    assert.equal(fragment.ok, true);
  });

  it("rejects an SVG whose declared size exceeds the pixel cap", () => {
    const huge = check(
      textBytes(`<svg xmlns="http://www.w3.org/2000/svg" width="8000" height="100"></svg>`),
      { mime: "image/svg+xml", filename: "huge.svg" },
    );
    assert.equal(huge.ok, false);
    if (!huge.ok) assert.equal(huge.code, "dimensions");

    const viewBox = check(
      textBytes(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9000 100"></svg>`),
      { mime: "image/svg+xml", filename: "huge.svg" },
    );
    assert.equal(viewBox.ok, false);
    if (!viewBox.ok) assert.equal(viewBox.code, "dimensions");
  });

  it("enforces the pixel-dimension cap", () => {
    assert.equal(validatePixelDimensions(1, 1).ok, true);
    assert.equal(validatePixelDimensions(MAX_PIXEL_DIMENSION, MAX_PIXEL_DIMENSION).ok, true);
    const over = validatePixelDimensions(MAX_PIXEL_DIMENSION + 1, 10);
    assert.equal(over.ok, false);
    if (!over.ok) assert.equal(over.code, "dimensions");
    assert.equal(validatePixelDimensions(0, 10).ok, false);
  });

  it("strips path segments from a display filename", () => {
    assert.equal(sanitizeDisplayFilename("..\\secret.png"), "secret.png");
    assert.equal(sanitizeDisplayFilename("a/b/logo.svg"), "logo.svg");
    assert.equal(sanitizeDisplayFilename("   "), "artwork");
  });
});
