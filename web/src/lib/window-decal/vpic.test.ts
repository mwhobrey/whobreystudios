import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseVpicPayload } from "./vpic";

describe("vPIC payload", () => {
  it("reads year, make, model, and body class", () => {
    const parsed = parseVpicPayload({
      Results: [
        {
          VIN: "1HGCM82633A004352",
          ModelYear: "2003",
          Make: "HONDA",
          Model: "Accord",
          BodyClass: "Coupe",
          ErrorCode: "0",
          ErrorText: "0 - VIN decoded clean. Check Digit (9th position) is correct",
        },
      ],
    });
    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      assert.equal(parsed.vehicle.make, "HONDA");
      assert.equal(parsed.vehicle.model, "Accord");
      assert.equal(parsed.vehicle.year, "2003");
      assert.equal(parsed.vehicle.bodyClass, "Coupe");
    }
  });

  it("fails closed when the decode has no make or model", () => {
    const parsed = parseVpicPayload({ Results: [{ ErrorText: "6 - Incomplete VIN" }] });
    assert.equal(parsed.ok, false);
  });
});