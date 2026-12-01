import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { removeCornerBackground } from "./background-key";

function image(width: number, height: number, paint: (x: number, y: number) => [number, number, number, number]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [r, g, b, a] = paint(x, y);
      const index = (y * width + x) * 4;
      data[index] = r;
      data[index + 1] = g;
      data[index + 2] = b;
      data[index + 3] = a;
    }
  }
  return data;
}

describe("corner background key", () => {
  it("clears a white field and keeps a red mark, including a hole of the same white", () => {
    const data = image(6, 6, (x, y) => {
      const inside = x >= 2 && x <= 3 && y >= 2 && y <= 3;
      return inside ? [200, 0, 0, 255] : [255, 255, 255, 255];
    });
    const next = removeCornerBackground(data, 6, 6, 10);
    const center = (2 * 6 + 2) * 4;
    assert.equal(next[center], 200);
    assert.equal(next[center + 3], 255);
    assert.equal(next[3], 0);
    const hole = data;
    hole[(2 * 6 + 2) * 4] = 255;
    hole[(2 * 6 + 2) * 4 + 1] = 255;
    hole[(2 * 6 + 2) * 4 + 2] = 255;
    const punched = removeCornerBackground(hole, 6, 6, 10);
    assert.equal(punched[(2 * 6 + 2) * 4 + 3], 0);
  });

  it("does not remove a color outside the tolerance", () => {
    const data = image(4, 4, (x, y) => (x === 1 && y === 1 ? [0, 0, 255, 255] : [255, 255, 255, 255]));
    const next = removeCornerBackground(data, 4, 4, 0);
    const blue = (1 * 4 + 1) * 4;
    assert.equal(next[blue + 2], 255);
    assert.equal(next[blue + 3], 255);
    assert.equal(next[3], 0);
  });
});
