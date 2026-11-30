import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CM_PER_INCH, clampSizeToProduction } from "./geometry";
import { DECAL_LIMITS, productionLimitMessage } from "./limits";

describe("decal production limits", () => {
  it("keeps the shorter side 0.8 inches under the MH721 manual cut width", () => {
    assert.equal(DECAL_LIMITS.officialMaxCutWidthIn, 24.8);
    assert.equal(DECAL_LIMITS.cutMarginIn, 0.8);
    assert.equal(DECAL_LIMITS.maxCutAcrossIn, 24);
    assert.ok(DECAL_LIMITS.maxCutAcrossIn < DECAL_LIMITS.officialMaxCutWidthIn);
    assert.ok(DECAL_LIMITS.officialMaxCutWidthIn - DECAL_LIMITS.maxCutAcrossIn <= 1);
  });

  it("uses a 150 foot ORACAL 651 roll for the long side", () => {
    assert.equal(DECAL_LIMITS.rollLengthFeet, 150);
    assert.equal(DECAL_LIMITS.rollLengthYards, 50);
    assert.equal(DECAL_LIMITS.maxRollLengthIn, 1800);
  });

  it("converts the roll and the cut width between yards, feet, inches, and centimetres", () => {
    assert.equal(DECAL_LIMITS.rollLengthYards * 3, DECAL_LIMITS.rollLengthFeet);
    assert.equal(DECAL_LIMITS.rollLengthFeet * 12, DECAL_LIMITS.maxRollLengthIn);
    assert.equal(DECAL_LIMITS.maxCutAcrossIn * CM_PER_INCH, 60.96);
    assert.equal(
      Math.round((DECAL_LIMITS.officialMaxCutWidthIn - DECAL_LIMITS.cutMarginIn) * 10) / 10,
      DECAL_LIMITS.maxCutAcrossIn,
    );
  });

  it("accepts the exact 24.0 inch and 150 foot boundaries", () => {
    const exact = clampSizeToProduction(DECAL_LIMITS.maxCutAcrossIn, DECAL_LIMITS.maxRollLengthIn, false);
    assert.equal(exact.widthIn, 24);
    assert.equal(exact.heightIn, 1800);
    const swapped = clampSizeToProduction(DECAL_LIMITS.maxRollLengthIn, DECAL_LIMITS.maxCutAcrossIn, false);
    assert.equal(swapped.widthIn, 1800);
    assert.equal(swapped.heightIn, 24);
  });

  it("reduces a size that crosses either boundary", () => {
    const tooWide = clampSizeToProduction(24.01, 24.01, false);
    assert.ok(Math.min(tooWide.widthIn, tooWide.heightIn) <= 24);
    const tooLong = clampSizeToProduction(10, 1800.01, false);
    assert.equal(tooLong.widthIn, 10);
    assert.equal(tooLong.heightIn, 1800);
    assert.match(
      productionLimitMessage(10, 1800.01, tooLong) ?? "",
      /150 foot vinyl roll/,
    );
    assert.match(
      productionLimitMessage(30, 30, clampSizeToProduction(30, 30, true)) ?? "",
      /24\.00 inches/,
    );
    assert.equal(productionLimitMessage(24, 1800, { widthIn: 24, heightIn: 1800 }), null);
  });

  it("turns zero, negative, and NaN sizes into the minimum decal", () => {
    for (const input of [
      [0, 0],
      [-4, 8],
      [Number.NaN, 12],
      [Number.POSITIVE_INFINITY, 6],
    ] as const) {
      const sized = clampSizeToProduction(input[0], input[1], false);
      assert.ok(Number.isFinite(sized.widthIn) && sized.widthIn >= 0.5);
      assert.ok(Number.isFinite(sized.heightIn) && sized.heightIn >= 0.5);
    }
    const locked = clampSizeToProduction(Number.NaN, Number.NaN, true);
    assert.equal(locked.widthIn, 0.5);
    assert.equal(locked.heightIn, 0.5);
  });
});
