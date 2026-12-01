import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fileFromStashedReference, REFERENCE_MAX_CHARS } from "./reference-stash";

const TINY_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

describe("stashed decal reference", () => {
  it("builds a file from a png data url", () => {
    const file = fileFromStashedReference({ filename: "logo.png", dataUrl: TINY_PNG });
    assert.ok(file);
    assert.equal(file.type, "image/png");
    assert.equal(file.name, "logo.png");
    assert.ok(file.size > 0);
  });

  it("rejects a non-image data url and an oversized payload", () => {
    assert.equal(
      fileFromStashedReference({ filename: "x", dataUrl: "data:text/html;base64,PGh0bWw+" }),
      null,
    );
    assert.equal(
      fileFromStashedReference({
        filename: "x.jpg",
        dataUrl: `data:image/jpeg;base64,${"A".repeat(REFERENCE_MAX_CHARS)}`,
      }),
      null,
    );
  });
});
