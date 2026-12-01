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
    const codes = ORACAL_651_SWATCHES.map((swatch) => swatch.code);
    assert.equal(new Set(codes).size, codes.length);
    assert.equal(codes.length, 80);
    assert.deepEqual(codes.slice(0, 4), ["000", "010", "010M", "020"]);
    assert.equal(codes.at(-1), "092");
    for (const swatch of ORACAL_651_SWATCHES) {
      assert.match(swatch.code, /^\d{3}M?$/);
      assert.match(swatch.hex, /^#[0-9a-f]{6}$/);
      assert.equal(swatch.approximate, true);
      assert.ok(swatch.name.length > 0);
    }
    const red = ORACAL_651_SWATCHES.find((swatch) => swatch.code === "031");
    assert.ok(red);
    assert.equal(red.name, "red");
    assert.deepEqual(swatchRgb(red), { r: 176, g: 0, b: 13 });
    assert.equal(ORACAL_651_SWATCHES.find((swatch) => swatch.code === "051")?.name, "gentian blue");
    assert.equal(ORACAL_651_SWATCHES.find((swatch) => swatch.code === "061")?.name, "green");
    assert.equal(ORACAL_651_SWATCHES.find((swatch) => swatch.code === "010M")?.name, "matte white");
    const rejected = parseOracalSwatches([{ code: "010", name: "white", hex: "white", approximate: true }]);
    assert.equal(rejected.success, false);
    const duplicate = parseOracalSwatches([
      { code: "010", name: "white", hex: "#e6e9ee", approximate: true },
      { code: "010", name: "white", hex: "#e6e9ee", approximate: true },
    ]);
    assert.equal(duplicate.success, false);
  });
});
