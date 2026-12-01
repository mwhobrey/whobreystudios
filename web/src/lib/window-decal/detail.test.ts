import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { assessDecalDetail, downsampleLongEdge, DETAIL_SAMPLE_EDGE } from "./detail";

function image(width: number, height: number, paint: (x: number, y: number) => [number, number, number, number]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [r, g, b, a] = paint(x, y);
      const index = (y * width + x) * 4;
      data[index] = r;
      data[index + 1] = g;
      data[index + 2] = b;
      data[index + 3] = a;
    }
  }
  return data;
}

describe("decal detail", () => {
  it("does not flag a flat two-color logo", () => {
    const data = image(32, 32, (x) => (x < 16 ? [176, 0, 13, 255] : [255, 255, 255, 255]));
    const result = assessDecalDetail(data, 32, 32);
    assert.equal(result.tooDetailed, false);
    assert.equal(result.significantColors, 2);
  });

  it("flags a synthetic gradient", () => {
    const data = image(48, 48, (x, y) => [
      Math.round((x * 255) / 47),
      Math.round((y * 255) / 47),
      40,
      255,
    ]);
    const result = assessDecalDetail(data, 48, 48);
    assert.equal(result.tooDetailed, true);
    assert.ok(result.smoothRatio >= 0.35);
  });

  it("flags synthetic noise that a color-share filter would hide", () => {
    let seed = 0x12345678;
    const next = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed;
    };
    const data = image(64, 64, () => [next() & 255, next() & 255, next() & 255, 255]);
    const result = assessDecalDetail(data, 64, 64);
    assert.equal(result.tooDetailed, true);
    assert.ok(result.edgeRatio >= 0.45);
    assert.ok(result.rawBuckets >= 64);
  });

  it("ignores transparent pixels", () => {
    const data = image(8, 8, (x, y) => (x === 0 && y === 0 ? [0, 0, 0, 255] : [10, 20, 30, 0]));
    const result = assessDecalDetail(data, 8, 8);
    assert.equal(result.opaquePixels, 1);
    assert.equal(result.tooDetailed, false);
  });

  it("samples the long edge down to the analysis size", () => {
    const data = image(800, 400, () => [0, 0, 0, 255]);
    const sampled = downsampleLongEdge(data, 800, 400);
    assert.equal(Math.max(sampled.width, sampled.height), DETAIL_SAMPLE_EDGE);
    assert.equal(sampled.width, 256);
    assert.equal(sampled.height, 128);
  });
});
