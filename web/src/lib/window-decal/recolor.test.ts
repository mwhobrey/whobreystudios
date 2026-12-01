import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ORACAL_651_SWATCHES, parseOracalSwatches, swatchRgb } from "./oracal-651";
import { RECOLOR_ALPHA_THRESHOLD, recolorToVinyl } from "./recolor";

describe("vinyl recolor", () => {
  it("paints opaque pixels one color and keeps alpha above the threshold", () => {
    const source = new Uint8ClampedArray([
      10, 20, 30, 255,
      1, 2, 3, 200,
      9, 9, 9, 10,
      4, 5, 6, 0,
    ]);
    const next = recolorToVinyl(source, { r: 176, g: 0, b: 13 });
    assert.deepEqual(Array.from(next.slice(0, 4)), [176, 0, 13, 255]);
    assert.deepEqual(Array.from(next.slice(4, 8)), [176, 0, 13, 200]);
    assert.deepEqual(Array.from(next.slice(8, 12)), [0, 0, 0, 0]);
    assert.deepEqual(Array.from(next.slice(12, 16)), [0, 0, 0, 0]);
    assert.ok(10 <= RECOLOR_ALPHA_THRESHOLD);
  });

  it("uses only the colors in the validated Oracal 651 list", () => {
    const codes = new Set(ORACAL_651_SWATCHES.map((swatch) => swatch.code));
    assert.equal(codes.size, ORACAL_651_SWATCHES.length);
    for (const code of ["010", "070", "031", "021", "057", "051", "068", "034", "073", "090", "091"]) {
      assert.equal(codes.has(code), true);
    }
    const red = ORACAL_651_SWATCHES.find((swatch) => swatch.code === "031");
    assert.ok(red);
    assert.equal(red.approximate, true);
    assert.deepEqual(swatchRgb(red), { r: 176, g: 0, b: 13 });
    const gentian = ORACAL_651_SWATCHES.find((swatch) => swatch.code === "051");
    assert.equal(gentian?.name, "Gentian blue");
    const green = ORACAL_651_SWATCHES.find((swatch) => swatch.code === "061");
    assert.equal(green?.name, "Green");
    const rejected = parseOracalSwatches([{ code: "010", name: "White", hex: "white", approximate: true }]);
    assert.equal(rejected.success, false);
  });
});
