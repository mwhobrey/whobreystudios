import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { colorSeparationMask, classifyArtworkColors, rgbToHex } from "./colors";
import { routeProduction } from "./production-routing";

function paint(
  width: number,
  height: number,
  pixel: (index: number) => [number, number, number, number],
): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let index = 0; index < width * height; index += 1) {
    const [r, g, b, a] = pixel(index);
    const offset = index * 4;
    data[offset] = r;
    data[offset + 1] = g;
    data[offset + 2] = b;
    data[offset + 3] = a;
  }
  return data;
}

function solid(count: number, color: [number, number, number, number]) {
  return paint(count, 1, () => color);
}

describe("color classification", () => {
  it("ignores transparent pixels and reports an empty image", () => {
    const clear = solid(12, [255, 0, 0, 0]);
    const result = classifyArtworkColors(clear, 12, 1);
    assert.equal(result.kind, "empty");
    assert.equal(result.opaquePixelCount, 0);
    assert.deepEqual(result.dominantColors, []);

    const belowCutoff = solid(4, [255, 0, 0, 15]);
    assert.equal(classifyArtworkColors(belowCutoff, 4, 1).kind, "empty");
  });

  it("classifies a solid color as single-color", () => {
    const red = solid(100, [255, 0, 0, 255]);
    const result = classifyArtworkColors(red, 100, 1);
    assert.equal(result.kind, "single");
    assert.equal(result.dominantColors.length, 1);
    assert.equal(result.dominantColors[0]?.hex, "#ff0000");
    assert.equal(result.dominantColors[0]?.share, 1);
    assert.equal(result.opaquePixelCount, 100);
  });

  it("keeps a mostly transparent file single-color when the ink is opaque", () => {
    const data = paint(100, 1, (index) => (index < 90 ? [255, 0, 0, 255] : [0, 0, 0, 0]));
    const result = classifyArtworkColors(data, 100, 1);
    assert.equal(result.kind, "single");
    assert.equal(result.opaquePixelCount, 90);
    assert.equal(result.dominantColors[0]?.hex, "#ff0000");
  });

  it("merges anti-aliased near-reds into one color", () => {
    const data = paint(100, 1, (index) => (index < 50 ? [255, 0, 0, 255] : [250, 10, 10, 255]));
    const result = classifyArtworkColors(data, 100, 1);
    assert.equal(result.kind, "single");
    assert.equal(result.dominantColors.length, 1);
    assert.ok((result.dominantColors[0]?.r ?? 0) > 240);
    assert.ok((result.dominantColors[0]?.g ?? 255) < 30);
  });

  it("folds a small gray halo into black instead of calling it a second ink", () => {
    const data = paint(100, 1, (index) => (index < 96 ? [0, 0, 0, 255] : [40, 40, 40, 255]));
    const result = classifyArtworkColors(data, 100, 1);
    assert.equal(result.kind, "single");
    assert.equal(result.dominantColors.length, 1);
    assert.ok((result.dominantColors[0]?.r ?? 255) < 20);
  });

  it("flags two substantial inks as multi-color", () => {
    const data = paint(100, 1, (index) => (index < 80 ? [255, 0, 0, 255] : [0, 0, 255, 255]));
    const result = classifyArtworkColors(data, 100, 1);
    assert.equal(result.kind, "multi");
    assert.equal(result.dominantColors.length, 2);
    const hexes = result.dominantColors.map((color) => color.hex).sort();
    assert.deepEqual(hexes, ["#0000ff", "#ff0000"]);
  });

  it("keeps a small but distinct accent color instead of treating it as edge noise", () => {
    const data = paint(100, 1, (index) => (index < 97 ? [0, 0, 0, 255] : [0, 0, 255, 255]));
    const result = classifyArtworkColors(data, 100, 1);
    assert.equal(result.kind, "multi");
    assert.equal(result.dominantColors.length, 2);
  });

  it("does not collapse a large gray area into black", () => {
    const data = paint(100, 1, (index) => (index < 70 ? [0, 0, 0, 255] : [140, 140, 140, 255]));
    const result = classifyArtworkColors(data, 100, 1);
    assert.equal(result.kind, "multi");
    assert.equal(result.dominantColors.length, 2);
  });

  it("routes single-color to cut vinyl and multi-color to review", () => {
    // Documents the default pending owner confirmation. Update with PRODUCTION_ROUTING.
    const single = routeProduction("single");
    assert.equal(single.path, "cut-vinyl");
    assert.equal(single.label, "Cut vinyl");
    assert.equal(single.needsReview, false);

    const multi = routeProduction("multi");
    assert.equal(multi.path, "needs-review");
    assert.equal(multi.needsReview, true);

    const empty = routeProduction("empty");
    assert.equal(empty.path, "needs-review");
    assert.equal(empty.needsReview, true);
  });
});

describe("color separation mask", () => {
  it("keeps pixels nearest the target ink and clears the rest", () => {
    const data = paint(2, 1, (index) => (index === 0 ? [255, 0, 0, 255] : [0, 0, 255, 255]));
    const mask = colorSeparationMask(
      data,
      2,
      1,
      { r: 255, g: 0, b: 0 },
      [{ r: 0, g: 0, b: 255 }],
    );
    assert.equal(mask[0], 255);
    assert.equal(mask[3], 255);
    assert.equal(mask[7], 0);
  });

  it("includes a near-match on the target layer and skips transparent pixels", () => {
    const data = paint(2, 1, (index) => (index === 0 ? [250, 10, 10, 255] : [255, 0, 0, 0]));
    const mask = colorSeparationMask(data, 2, 1, { r: 255, g: 0, b: 0 }, []);
    assert.equal(mask[3], 255);
    assert.equal(mask[7], 0);
    assert.equal(rgbToHex(mask[0] ?? 0, mask[1] ?? 0, mask[2] ?? 0), "#fa0a0a");
  });
});
