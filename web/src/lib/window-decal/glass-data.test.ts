import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DECAL_LIMITS } from "./limits";
import {
  CLASS_DEFAULT_NOTE,
  EMPTY_OPENING,
  NO_VERIFIED_SIZE_NOTE,
  VERIFIED_GLASS,
  editOpening,
  fieldsFromVerified,
  loadVerifiedGlass,
  matchVerifiedGlass,
  openingAfterDecode,
  resolveOpeningSize,
  type GlassEntry,
} from "./glass-data";
import { getVehicle } from "./vehicles";

const fixture = {
  entries: [
    {
      yearFrom: 2018,
      yearTo: 2020,
      make: " Example ",
      model: "Testcar",
      body: "Sedan",
      window: "rear",
      widthIn: 30,
      heightIn: 20,
      source: "https://example.test/glass",
      partNumber: "FAKE-1",
      verified: true,
    },
    {
      year: 2019,
      make: "Example",
      model: "Testcar",
      window: "front_side_left",
      widthIn: 40,
      heightIn: 10,
      source: "fixture side",
      verified: true,
    },
    {
      year: 2019,
      make: "Example",
      model: "Testcar",
      window: "rear",
      widthIn: 10,
      heightIn: 10,
      source: "not checked",
      verified: false,
    },
    {
      yearFrom: 2022,
      yearTo: 2019,
      make: "Example",
      model: "Testcar",
      window: "rear",
      widthIn: 10,
      heightIn: 10,
      source: "bad range",
      verified: true,
    },
    { make: "Nope" },
  ],
};

describe("glass data", () => {
  const loaded = loadVerifiedGlass(fixture);

  it("keeps only verified, valid rows and ignores the rest", () => {
    assert.equal(loaded.length, 2);
    assert.ok(loaded.every((entry) => entry.verified));
    assert.equal(loaded.some((entry) => entry.source === "not checked"), false);
    assert.equal(loaded.some((entry) => entry.source === "bad range"), false);
    assert.equal(VERIFIED_GLASS.length, 0);
  });

  it("matches a year inside the range, ignoring case and extra spaces", () => {
    const hits = matchVerifiedGlass(loaded, {
      year: "2019",
      make: "  example ",
      model: "TESTCAR",
      body: "sedan",
    });
    assert.equal(hits.length, 2);
    assert.deepEqual(
      matchVerifiedGlass(loaded, { year: 2017, make: "Example", model: "Testcar" }).map((e) => e.window),
      [],
    );
    assert.deepEqual(
      matchVerifiedGlass(loaded, { year: 2021, make: "Example", model: "Testcar" }).map((e) => e.window),
      [],
    );
  });

  it("leaves manual fields empty when nothing verified matches", () => {
    const next = openingAfterDecode(EMPTY_OPENING, []);
    assert.equal(next.widthIn, "");
    assert.equal(next.heightIn, "");
    assert.equal(NO_VERIFIED_SIZE_NOTE.includes("No verified size"), true);
  });

  it("keeps a typed size until a verified window is selected again", () => {
    const rear = loaded.find((entry) => entry.window === "rear") as GlassEntry;
    const filled = fieldsFromVerified(rear);
    assert.equal(filled.widthIn, "30");
    assert.equal(filled.heightIn, "20");
    assert.ok(Math.min(rear.widthIn, rear.heightIn) <= DECAL_LIMITS.maxCutAcrossIn);
    const typed = editOpening(filled, "widthIn", "33.5");
    const afterMiss = openingAfterDecode(typed, []);
    assert.equal(afterMiss.widthIn, "33.5");
    assert.equal(afterMiss.heightIn, "20");
    const again = fieldsFromVerified(rear);
    assert.equal(again.widthIn, "30");
  });

  it("clamps a verified size that is past the cutter", () => {
    const huge = loadVerifiedGlass({
      entries: [
        {
          year: 2020,
          make: "Example",
          model: "Wide",
          window: "rear",
          widthIn: 48,
          heightIn: 30,
          source: "fixture",
          verified: true,
        },
      ],
    })[0]!;
    const fields = fieldsFromVerified(huge);
    assert.ok(Math.min(Number(fields.widthIn), Number(fields.heightIn)) <= DECAL_LIMITS.maxCutAcrossIn);
  });

  it("uses the class default when the opening fields are empty", () => {
    const windshield = getVehicle("sedan")?.windows.find((entry) => entry.id === "windshield");
    assert.ok(windshield);
    assert.equal(windshield.widthIn, 58);
    assert.equal(windshield.heightIn, 30);
    const resolved = resolveOpeningSize(EMPTY_OPENING, windshield);
    assert.equal(resolved.kind, "class");
    assert.equal(resolved.widthIn, 58);
    assert.equal(resolved.heightIn, 30);
    assert.match(CLASS_DEFAULT_NOTE, /Typical size/);
  });

  it("prefers a typed size, then a verified size, then the class default", () => {
    const fallback = { widthIn: 58, heightIn: 30 };
    const rear = loaded.find((entry) => entry.window === "rear") as GlassEntry;
    const verified = fieldsFromVerified(rear);
    const fromVerified = resolveOpeningSize(verified, fallback);
    assert.equal(fromVerified.kind, "verified");
    assert.equal(fromVerified.widthIn, 30);
    assert.equal(fromVerified.heightIn, 20);
    const typed = editOpening(verified, "widthIn", "12");
    const fromTyped = resolveOpeningSize(typed, fallback);
    assert.equal(fromTyped.kind, "typed");
    assert.equal(fromTyped.widthIn, 12);
    assert.equal(fromTyped.heightIn, 20);
    const partial = editOpening(EMPTY_OPENING, "widthIn", "12");
    const fromPartial = resolveOpeningSize(partial, fallback);
    assert.equal(fromPartial.kind, "class");
    assert.equal(fromPartial.heightIn, 30);
  });
});
