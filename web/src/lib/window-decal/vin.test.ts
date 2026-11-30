import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { validateVin, vinCheckDigit } from "./vin";

describe("VIN validation", () => {
  it("accepts a known VIN and ignores spaces", () => {
    const result = validateVin("1HGCM82633A004352");
    assert.equal(result.ok, true);
    assert.equal(vinCheckDigit("1HGCM82633A004352"), "3");
    const spaced = validateVin("1hg cm82633 a004352");
    assert.equal(spaced.ok, true);
  });

  it("rejects I, O, Q, the wrong length, and a bad check digit", () => {
    const short = validateVin("1HGCM82633A00435");
    assert.equal(short.ok, false);
    if (!short.ok) assert.match(short.message, /17/);
    const letter = validateVin("1HGCM826I3A004352");
    assert.equal(letter.ok, false);
    if (!letter.ok) assert.match(letter.message, /I, O, or Q/);
    const bad = validateVin("1HGCM82633A004353");
    assert.equal(bad.ok, false);
    if (!bad.ok) assert.match(bad.message, /check digit/);
  });
});
