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

  it("accepts lowercase and returns the normalized VIN", () => {
    const result = validateVin("1hgcm82633a004352");
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.vin, "1HGCM82633A004352");
  });

  it("requires exactly 17 characters", () => {
    for (const raw of ["", "1HGCM82633A00435", "1HGCM82633A0043522"]) {
      const result = validateVin(raw);
      assert.equal(result.ok, false);
      if (!result.ok) assert.match(result.message, /17/);
    }
  });

  it("rejects I, O, and Q", () => {
    for (const raw of ["1HGCM826I3A004352", "1HGCM826O3A004352", "1HGCM826Q3A004352"]) {
      const result = validateVin(raw);
      assert.equal(result.ok, false);
      if (!result.ok) assert.match(result.message, /I, O, or Q/);
    }
  });

  it("rejects a 17-character VIN whose check digit does not match", () => {
    const bad = validateVin("1HGCM82633A004353");
    assert.equal(bad.ok, false);
    if (!bad.ok) assert.match(bad.message, /check digit/);
    assert.notEqual(vinCheckDigit("1HGCM82633A004353"), "3");
  });
});
