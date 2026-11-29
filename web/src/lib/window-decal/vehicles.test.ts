import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { VEHICLES, getVehicle, getVehicleWindow } from "./vehicles";

const REQUIRED_WINDOWS = ["windshield", "rear", "driver", "passenger"] as const;

describe("vehicle glass data", () => {
  it("includes the customer-facing vehicle types and core windows", () => {
    const ids = VEHICLES.map((vehicle) => vehicle.id);
    assert.deepEqual(ids, ["sedan", "suv", "pickup", "hatchback", "van"]);
    for (const vehicle of VEHICLES) {
      for (const windowId of REQUIRED_WINDOWS) {
        const glass = getVehicleWindow(vehicle, windowId);
        assert.ok(glass, `${vehicle.id} is missing ${windowId}`);
        assert.ok(glass.widthIn >= 15 && glass.widthIn <= 80);
        assert.ok(glass.heightIn >= 12 && glass.heightIn <= 40);
        assert.ok(glass.outline.length >= 3);
        for (const point of glass.outline) {
          assert.ok(point.x >= 0 && point.x <= 1);
          assert.ok(point.y >= 0 && point.y <= 1);
        }
      }
      const windowIds = vehicle.windows.map((entry) => entry.id);
      assert.equal(new Set(windowIds).size, windowIds.length);
    }
  });

  it("looks up a vehicle and window by id", () => {
    const sedan = getVehicle("sedan");
    assert.ok(sedan);
    assert.equal(getVehicleWindow(sedan, "rear")?.widthIn, 48);
    assert.equal(getVehicle("missing"), undefined);
  });
});
