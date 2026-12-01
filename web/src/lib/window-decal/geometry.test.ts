import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CM_PER_INCH,
  centerDecal,
  clampDecalToWindow,
  fitExistingDecal,
  fillWindowDecal,
  initialDecalRect,
  inchesToCm,
  measurePlacement,
  moveDecal,
  rectInsideWindow,
  resizeAboutCenter,
  resizeDecal,
  type DecalRect,
  type WindowInches,
} from "./geometry";

function close(actual: number, expected: number, epsilon = 1e-6) {
  assert.ok(
    Math.abs(actual - expected) <= epsilon,
    `expected ${expected}, got ${actual}`,
  );
}

function closeRect(actual: DecalRect, expected: DecalRect) {
  close(actual.xIn, expected.xIn);
  close(actual.yIn, expected.yIn);
  close(actual.widthIn, expected.widthIn);
  close(actual.heightIn, expected.heightIn);
}

const glass: WindowInches = { widthIn: 100, heightIn: 80 };

describe("placement math", () => {
  it("converts inches to centimetres", () => {
    close(CM_PER_INCH, 2.54);
    close(inchesToCm(10), 25.4);
    close(inchesToCm(0), 0);
  });

  it("measures edge offsets and center offset", () => {
    const centered = measurePlacement(glass, { xIn: 40, yIn: 35, widthIn: 20, heightIn: 10 });
    close(centered.fromLeftIn, 40);
    close(centered.fromRightIn, 40);
    close(centered.fromTopIn, 35);
    close(centered.fromBottomIn, 35);
    close(centered.fromCenterXIn, 0);
    close(centered.fromCenterYIn, 0);
    close(centered.widthCm, 50.8);
    close(centered.heightCm, 25.4);

    const corner = measurePlacement(
      { widthIn: 100, heightIn: 40 },
      { xIn: 0, yIn: 0, widthIn: 10, heightIn: 10 },
    );
    close(corner.fromLeftIn, 0);
    close(corner.fromRightIn, 90);
    close(corner.fromTopIn, 0);
    close(corner.fromBottomIn, 30);
    close(corner.fromCenterXIn, -45);
    close(corner.fromCenterYIn, -15);
    close(corner.fromCenterXCm, -45 * 2.54);
    close(corner.fromLeftCm, 0);
  });

  it("places a new decal centered inside the glass, keeping image aspect", () => {
    const wide = initialDecalRect({ widthIn: 48, heightIn: 18 }, 2);
    close(wide.widthIn, 16.2);
    close(wide.heightIn, 8.1);
    close(wide.xIn, (48 - 16.2) / 2);
    close(wide.yIn, (18 - 8.1) / 2);
    assert.ok(rectInsideWindow({ widthIn: 48, heightIn: 18 }, wide));

    const square = initialDecalRect({ widthIn: 48, heightIn: 18 }, 1);
    close(square.widthIn, 8.1);
    close(square.heightIn, 8.1);
    close(square.xIn, (48 - 8.1) / 2);
    close(square.yIn, (18 - 8.1) / 2);
  });
});

describe("center in the opening", () => {
  const glass: WindowInches = { widthIn: 40, heightIn: 20 };
  const parked: DecalRect = { xIn: 2, yIn: 1, widthIn: 10, heightIn: 6 };

  it("centers both axes and keeps the size", () => {
    const next = centerDecal(glass, parked, "both");
    closeRect(next, { xIn: 15, yIn: 7, widthIn: 10, heightIn: 6 });
    assert.equal(rectInsideWindow(glass, next), true);
  });

  it("centers horizontally and leaves the vertical position", () => {
    const next = centerDecal(glass, parked, "horizontal");
    closeRect(next, { xIn: 15, yIn: 1, widthIn: 10, heightIn: 6 });
  });

  it("centers vertically and leaves the horizontal position", () => {
    const next = centerDecal(glass, parked, "vertical");
    closeRect(next, { xIn: 2, yIn: 7, widthIn: 10, heightIn: 6 });
  });

  it("centers an axis that is larger than the opening with equal overhang", () => {
    const wide: DecalRect = { xIn: 4, yIn: 1, widthIn: 50, heightIn: 4 };
    const next = centerDecal(glass, wide, "both");
    close(next.widthIn, 50);
    close(next.heightIn, 4);
    close(next.xIn, -5);
    close(next.yIn, 8);
    close(next.xIn + next.widthIn - glass.widthIn, -next.xIn);
    assert.equal(rectInsideWindow(glass, next), false);
  });
});

describe("move and clamp", () => {
  const origin: DecalRect = { xIn: 10, yIn: 10, widthIn: 20, heightIn: 10 };

  it("moves by the pointer delta", () => {
    closeRect(moveDecal(glass, origin, 5, -3), { xIn: 15, yIn: 7, widthIn: 20, heightIn: 10 });
  });

  it("lets a drag overhang and keeps a sliver of the decal on the glass", () => {
    const parked = moveDecal(glass, origin, -50, 200);
    closeRect(parked, { xIn: -19.5, yIn: 79.5, widthIn: 20, heightIn: 10 });
    assert.equal(rectInsideWindow(glass, parked), false);
  });

  it("keeps a decal that is larger than the glass when the cutter allows it", () => {
    const clamped = clampDecalToWindow(
      { widthIn: 30, heightIn: 12 },
      { xIn: 10, yIn: 10, widthIn: 40, heightIn: 20 },
    );
    close(clamped.widthIn, 40);
    close(clamped.heightIn, 20);
    assert.ok(clamped.xIn < 0 || clamped.xIn + clamped.widthIn > 30);
  });

  it("keeps a fitting decal and only clamps position when the glass changes", () => {
    const fitted = fitExistingDecal(
      { widthIn: 30, heightIn: 40 },
      { xIn: 40, yIn: 2, widthIn: 10, heightIn: 10 },
      true,
    );
    closeRect(fitted, { xIn: 29.5, yIn: 2, widthIn: 10, heightIn: 10 });
  });

  it("keeps a decal that overhangs the next glass when the cutter allows it", () => {
    const fitted = fitExistingDecal(
      { widthIn: 20, heightIn: 10 },
      { xIn: 0, yIn: 0, widthIn: 40, heightIn: 10 },
      true,
    );
    close(fitted.widthIn, 40);
    close(fitted.heightIn, 10);
    close(fitted.widthIn / fitted.heightIn, 4);
    assert.equal(rectInsideWindow({ widthIn: 20, heightIn: 10 }, fitted), false);
  });
});

describe("resize handles", () => {
  const origin: DecalRect = { xIn: 10, yIn: 10, widthIn: 20, heightIn: 10 };

  it("grows the east edge without changing height when aspect is unlocked", () => {
    const next = resizeDecal({
      glass,
      origin,
      handle: "e",
      dxIn: 10,
      dyIn: 4,
      lockAspect: false,
    });
    closeRect(next, { xIn: 10, yIn: 10, widthIn: 30, heightIn: 10 });
  });

  it("keeps aspect ratio from the corner that moves the most", () => {
    const next = resizeDecal({
      glass,
      origin,
      handle: "se",
      dxIn: 10,
      dyIn: 1,
      lockAspect: true,
    });
    closeRect(next, { xIn: 10, yIn: 10, widthIn: 30, heightIn: 15 });
    close(next.widthIn / next.heightIn, 2);
  });

  it("may overhang the glass and stops at the cutter width", () => {
    const next = resizeDecal({
      glass: { widthIn: 100, heightIn: 80 },
      origin: { xIn: 70, yIn: 10, widthIn: 20, heightIn: 10 },
      handle: "se",
      dxIn: 80,
      dyIn: 0,
      lockAspect: true,
    });
    close(next.widthIn / next.heightIn, 2);
    close(Math.min(next.widthIn, next.heightIn), 24);
    assert.ok(next.xIn + next.widthIn > 100);
  });

  it("anchors the opposite corner when dragging the northwest handle", () => {
    const next = resizeDecal({
      glass,
      origin: { xIn: 5, yIn: 5, widthIn: 20, heightIn: 10 },
      handle: "nw",
      dxIn: -2,
      dyIn: -2,
      lockAspect: false,
    });
    closeRect(next, { xIn: 3, yIn: 3, widthIn: 22, heightIn: 12 });
  });

  it("scales an edge handle from the opposite edge and recenters the other axis", () => {
    const next = resizeDecal({
      glass,
      origin,
      handle: "e",
      dxIn: 10,
      dyIn: 0,
      lockAspect: true,
    });
    close(next.widthIn, 30);
    close(next.heightIn, 15);
    close(next.xIn, 10);
    close(next.yIn, 7.5);
    close(next.widthIn / next.heightIn, 2);
  });

  it("overhangs a short opening when an aspect-locked edge grows", () => {
    const opening: WindowInches = { widthIn: 100, heightIn: 30 };
    const next = resizeDecal({
      glass: opening,
      origin: { xIn: 5, yIn: 2, widthIn: 20, heightIn: 10 },
      handle: "e",
      dxIn: 10,
      dyIn: 0,
      lockAspect: true,
    });
    close(next.widthIn, 30);
    close(next.heightIn, 15);
    close(next.xIn, 5);
    close(next.yIn, -0.5);
    assert.equal(rectInsideWindow(opening, next), false);
  });

  it("ignores a zero delta", () => {
    closeRect(
      resizeDecal({ glass, origin, handle: "se", dxIn: 0, dyIn: 0, lockAspect: true }),
      origin,
    );
  });

  it("resizes about the center from a typed width and keeps aspect", () => {
    const next = resizeAboutCenter({
      glass,
      decal: { xIn: 40, yIn: 20, widthIn: 20, heightIn: 10 },
      widthIn: 40,
      lockAspect: true,
    });
    closeRect(next, { xIn: 30, yIn: 15, widthIn: 40, heightIn: 20 });
  });

  it("scales a typed size down to the cutter instead of the glass", () => {
    const next = resizeAboutCenter({
      glass: { widthIn: 100, heightIn: 50 },
      decal: { xIn: 40, yIn: 20, widthIn: 20, heightIn: 10 },
      widthIn: 200,
      lockAspect: true,
    });
    close(next.widthIn, 48);
    close(next.heightIn, 24);
    assert.ok(next.widthIn > 100 || next.heightIn <= 50);
  });

  it("fills a 48 by 18 rear window and can overhang it", () => {
    const rear: WindowInches = { widthIn: 48, heightIn: 18 };
    const filled = fillWindowDecal(
      rear,
      { xIn: 10, yIn: 4, widthIn: 16, heightIn: 8 },
      false,
    );
    closeRect(filled, { xIn: 0, yIn: 0, widthIn: 48, heightIn: 18 });
    assert.ok(rectInsideWindow(rear, filled));

    const over = resizeAboutCenter({
      glass: rear,
      decal: { xIn: 0, yIn: 0, widthIn: 48, heightIn: 18 },
      widthIn: 48,
      heightIn: 24,
      lockAspect: false,
    });
    close(over.widthIn, 48);
    close(over.heightIn, 24);
    assert.ok(over.yIn < 0);
    assert.equal(rectInsideWindow(rear, over), false);
  });
});
