import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DECAL_LIMITS } from "./limits";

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
});
