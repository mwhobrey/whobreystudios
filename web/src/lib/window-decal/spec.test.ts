import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildProductionSpec, formatProductionSpecJson, formatProductionSpecText } from "./spec";

describe("production spec", () => {
  const spec = buildProductionSpec({
    generatedAt: "2026-11-29T00:00:00.000Z",
    sourceFileName: "logo.png",
    vehicleId: "sedan",
    vehicleLabel: "Sedan",
    vehicleClass: "Midsize sedan",
    windowId: "rear",
    windowLabel: "Rear window",
    glass: { widthIn: 48, heightIn: 18 },
    decal: { xIn: 10, yIn: 4, widthIn: 12.5, heightIn: 6.25 },
    dimensionSource: "Class approximation · Sedan",
    colorKind: "single",
    dominantColors: [
      { r: 17, g: 17, b: 17, hex: "#111111", pixelCount: 100, share: 1 },
    ],
  });

  it("rounds size and placement in inches and centimetres", () => {
    assert.equal(spec.decal.widthIn, 12.5);
    assert.equal(spec.decal.heightIn, 6.25);
    assert.equal(spec.decal.widthCm, 31.75);
    assert.equal(spec.decal.heightCm, 15.88);
    assert.equal(spec.placement.fromLeftIn, 10);
    assert.equal(spec.placement.fromRightIn, 25.5);
    assert.equal(spec.placement.fromTopIn, 4);
    assert.equal(spec.placement.fromBottomIn, 7.75);
    assert.equal(spec.placement.fromCenterXIn, -7.75);
    assert.equal(spec.placement.fromCenterYIn, -1.88);
    assert.equal(spec.placement.fromLeftCm, 25.4);
    assert.equal(spec.color.productionPath, "cut-vinyl");
    assert.equal(spec.color.productionLabel, "Cut vinyl");
    assert.equal(spec.color.needsReview, false);
    assert.match(spec.color.routingAssumption, /pending owner confirmation/i);
    assert.equal(spec.overhangsOpening, false);
    assert.equal(spec.cut.acrossIn, 6.25);
    assert.equal(spec.cut.alongIn, 12.5);
    assert.equal(spec.cut.withinLimits, true);
    assert.equal(spec.dimensionSource, "Class approximation · Sedan");
  });

  it("writes a text summary and JSON that carry the same production numbers", () => {
    const text = formatProductionSpecText(spec);
    assert.match(text, /12\.50 in × 6\.25 in/);
    assert.match(text, /31\.75 cm × 15\.88 cm/);
    assert.match(text, /Left: 10\.00 in/);
    assert.match(text, /Production path: Cut vinyl/);
    assert.match(text, /Cut across \(shorter side\): 6\.25 in/);
    assert.match(text, /sits inside the window opening/);
    assert.match(text, /#111111/);

    const parsed = JSON.parse(formatProductionSpecJson(spec)) as typeof spec;
    assert.equal(parsed.decal.widthIn, 12.5);
    assert.equal(parsed.placement.fromCenterYIn, -1.88);
    assert.equal(parsed.color.productionPath, "cut-vinyl");
  });

  it("flags multi-color artwork as needing review", () => {
    const multi = buildProductionSpec({
      generatedAt: "2026-11-29T00:00:00.000Z",
      sourceFileName: "badge.png",
      vehicleId: "suv",
      vehicleLabel: "SUV",
      vehicleClass: "Compact crossover",
      windowId: "windshield",
      windowLabel: "Front windshield",
      glass: { widthIn: 56, heightIn: 33 },
      decal: { xIn: 0, yIn: 0, widthIn: 10, heightIn: 10 },
      dimensionSource: "Class approximation · SUV",
      colorKind: "multi",
      dominantColors: [
        { r: 255, g: 0, b: 0, hex: "#ff0000", pixelCount: 50, share: 0.5 },
        { r: 0, g: 0, b: 255, hex: "#0000ff", pixelCount: 50, share: 0.5 },
      ],
    });
    assert.equal(multi.color.productionPath, "needs-review");
    assert.equal(multi.color.needsReview, true);
    assert.match(formatProductionSpecText(multi), /Needs review: yes/);
  });
});
