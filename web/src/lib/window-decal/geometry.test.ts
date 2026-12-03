import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CM_PER_INCH,
  clampDecalToWindow,
  fitExistingDecal,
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

describe("move and clamp", () => {
  const origin: DecalRect = { xIn: 10, yIn: 10, widthIn: 20, heightIn: 10 };

  it("moves by the pointer delta", () => {
    closeRect(moveDecal(glass, origin, 5, -3), { xIn: 15, yIn: 7, widthIn: 20, heightIn: 10 });
  });

  it("keeps the decal inside the glass when the drag would leave", () => {
    const parked = moveDecal(glass, origin, -50, 200);
    closeRect(parked, { xIn: 0, yIn: 70, widthIn: 20, heightIn: 10 });
    assert.ok(rectInsideWindow(glass, parked));
  });

  it("shrinks a rect that is larger than the glass", () => {
    const clamped = clampDecalToWindow(
      { widthIn: 30, heightIn: 12 },
      { xIn: 10, yIn: 10, widthIn: 40, heightIn: 20 },
    );
    close(clamped.widthIn, 30);
    close(clamped.heightIn, 12);
    close(clamped.xIn, 0);
    close(clamped.yIn, 0);
  });

  it("keeps a fitting decal and only clamps position when the glass changes", () => {
    const fitted = fitExistingDecal(
      { widthIn: 30, heightIn: 40 },
      { xIn: 40, yIn: 2, widthIn: 10, heightIn: 10 },
      true,
    );
    closeRect(fitted, { xIn: 20, yIn: 2, widthIn: 10, heightIn: 10 });
  });

  it("shrinks with aspect lock when the decal cannot fit the next glass", () => {
    const fitted = fitExistingDecal(
      { widthIn: 20, heightIn: 10 },
      { xIn: 0, yIn: 0, widthIn: 40, heightIn: 10 },
      true,
    );
    close(fitted.widthIn / fitted.heightIn, 4);
    assert.ok(rectInsideWindow({ widthIn: 20, heightIn: 10 }, fitted));
    close(fitted.widthIn, 20);
    close(fitted.heightIn, 5);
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

  it("stops at the glass edge and keeps aspect ratio", () => {
    const next = resizeDecal({
      glass: { widthIn: 100, heightIn: 80 },
      origin: { xIn: 70, yIn: 10, widthIn: 20, heightIn: 10 },
      handle: "se",
      dxIn: 40,
      dyIn: 0,
      lockAspect: true,
    });
    closeRect(next, { xIn: 70, yIn: 10, widthIn: 30, heightIn: 15 });
    close(next.widthIn / next.heightIn, 2);
    assert.ok(rectInsideWindow({ widthIn: 100, heightIn: 80 }, next));
  });

  it("anchors the opposite corner when dragging the northwest handle into the corner", () => {
    const next = resizeDecal({
      glass,
      origin: { xIn: 5, yIn: 5, widthIn: 20, heightIn: 10 },
      handle: "nw",
      dxIn: -20,
      dyIn: -20,
      lockAspect: false,
    });
    closeRect(next, { xIn: 0, yIn: 0, widthIn: 25, heightIn: 15 });
    assert.ok(rectInsideWindow(glass, next));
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

  it("does not leave the glass when an aspect-locked edge would", () => {
    const opening: WindowInches = { widthIn: 100, heightIn: 30 };
    const next = resizeDecal({
      glass: opening,
      origin: { xIn: 5, yIn: 2, widthIn: 20, heightIn: 10 },
      handle: "e",
      dxIn: 10,
      dyIn: 0,
      lockAspect: true,
    });
    assert.ok(rectInsideWindow(opening, next));
    close(next.widthIn / next.heightIn, 2, 1e-6);
    close(next.xIn, 5);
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

  it("refuses a typed size larger than the glass while keeping aspect", () => {
    const next = resizeAboutCenter({
      glass: { widthIn: 100, heightIn: 50 },
      decal: { xIn: 40, yIn: 20, widthIn: 20, heightIn: 10 },
      widthIn: 200,
      lockAspect: true,
    });
    close(next.widthIn, 100);
    close(next.heightIn, 50);
    assert.ok(rectInsideWindow({ widthIn: 100, heightIn: 50 }, next));
  });
});
