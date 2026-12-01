import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  COMMON_US_MODELS,
  MODEL_GLASS_TABLE,
  classIdForBody,
  lookupModelGlass,
} from "./model-glass";

describe("model glass lookup", () => {
  it("lists the common US nameplates and does not invent window sizes", () => {
    assert.ok(COMMON_US_MODELS.length >= 15 && COMMON_US_MODELS.length <= 20);
    assert.equal(MODEL_GLASS_TABLE.length, 0);
    assert.equal(
      lookupModelGlass({ year: "2024", make: "Honda", model: "Accord", bodyClass: "Sedan" }),
      null,
    );
  });

  it("maps vPIC body class onto the class approximations", () => {
    assert.equal(classIdForBody("Sedan/Saloon"), "sedan");
    assert.equal(classIdForBody("Coupe"), "sedan");
    assert.equal(classIdForBody("Sport Utility Vehicle (SUV)/Multi-Purpose Vehicle (MPV)"), "suv");
    assert.equal(classIdForBody("Pickup"), "truck");
    assert.equal(classIdForBody("Hatchback/Liftback/Notchback"), "hatchback");
    assert.equal(classIdForBody("Minivan"), "van");
    assert.equal(classIdForBody(""), null);
    assert.equal(classIdForBody("Motorcycle"), null);
  });
});
