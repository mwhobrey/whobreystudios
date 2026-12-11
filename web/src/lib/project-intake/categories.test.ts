import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  INTAKE_CATEGORIES,
  getIntakeCategory,
  intakeDetailsHref,
  isRetiredIntakeProjectType,
  normalizeIntakeProjectType,
} from "./categories";

const OFFERED_SLUGS = ["digital", "3d-printing", "vinyl", "other"] as const;

const RETIRED_LABELS = [
  "Photography",
  "photography",
  "Aerial",
  "Aerial Photography / Videography",
  "Aerial Photography/Videography",
  "aerial photo/video",
  "Aerial Photo / Video",
  "drone",
  "Drone Photography",
  "drone videography",
  "Drone photo/video",
];

describe("intake categories", () => {
  it("offers only digital, 3D printing, vinyl, and something else", () => {
    assert.deepEqual(
      INTAKE_CATEGORIES.map((category) => category.slug),
      [...OFFERED_SLUGS],
    );
    const labels = INTAKE_CATEGORIES.map((category) => category.label.toLowerCase());
    assert.equal(labels.some((label) => label.includes("photo")), false);
    assert.equal(labels.some((label) => label.includes("aerial")), false);
    assert.equal(labels.some((label) => label.includes("drone")), false);
  });

  it("does not resolve retired category slugs to a details step", () => {
    for (const slug of ["photography", "aerial", "drone", "aerial-photo-video"]) {
      assert.equal(getIntakeCategory(slug), null);
    }
    assert.equal(getIntakeCategory(null), null);
    assert.equal(getIntakeCategory("digital")?.label, "Digital Graphics");
    assert.equal(intakeDetailsHref("digital", "logo"), "/projects/new/details?category=digital&kind=logo");
    assert.equal(intakeDetailsHref("vinyl"), "/projects/new/details?category=vinyl");
    assert.equal(intakeDetailsHref("3d-printing"), "/projects/new/details?category=3d-printing");
  });

  it("rejects retired project types without rewriting stored labels", () => {
    for (const label of RETIRED_LABELS) {
      assert.equal(isRetiredIntakeProjectType(label), true, label);
    }
    for (const category of INTAKE_CATEGORIES) {
      assert.equal(isRetiredIntakeProjectType(category.label), false);
      assert.equal(isRetiredIntakeProjectType(category.slug), false);
    }
    assert.equal(isRetiredIntakeProjectType("Product photo for a menu"), false);
    assert.equal(isRetiredIntakeProjectType("Drone-inspired logo"), false);
    assert.equal(
      normalizeIntakeProjectType("  Aerial Photography / Videography  "),
      "aerial photography/videography",
    );
  });

  it("keeps photography and aerial copy off the offered detail descriptions", () => {
    const copy = INTAKE_CATEGORIES.map((category) => category.description).join("\n");
    assert.equal(/photograph/i.test(copy), false);
    assert.equal(/aerial/i.test(copy), false);
    assert.equal(/drone/i.test(copy), false);
  });
});
