import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { RETIRED_INTAKE_PROJECT_TYPE_MESSAGE } from "../project-intake/categories";
import { createProjectBodySchema } from "./project";

const offered = {
  fullName: "Ada Lovelace",
  phone: "555-0100",
  contactEmail: "ada@example.com",
  preferredContactMethod: "email",
  projectType: "Digital Graphics",
  serviceTypeId: undefined,
  notes: "Please include a photo of the storefront in the brand sheet.",
};

describe("create project intake schema", () => {
  it("accepts the remaining intake categories and custom types", () => {
    for (const projectType of [
      "Digital Graphics",
      "Logo Design",
      "3D Printing",
      "Vinyl Decals",
      "Window lettering for a cafe",
      "Drone-inspired logo",
    ]) {
      const parsed = createProjectBodySchema.safeParse({ ...offered, projectType });
      assert.equal(parsed.success, true, projectType);
    }
  });

  it("rejects photography and aerial project types submitted from the form", () => {
    for (const projectType of [
      "Photography",
      " photography ",
      "Aerial Photography / Videography",
      "aerial photography/videography",
      "aerial photo/video",
      "Drone",
      "Drone Photography",
    ]) {
      const parsed = createProjectBodySchema.safeParse({ ...offered, projectType });
      assert.equal(parsed.success, false, projectType);
      if (!parsed.success) {
        const message = parsed.error.flatten().fieldErrors.projectType?.[0];
        assert.equal(message, RETIRED_INTAKE_PROJECT_TYPE_MESSAGE);
      }
    }
  });

  it("still requires some project type when no service catalog id is sent", () => {
    const parsed = createProjectBodySchema.safeParse({ ...offered, projectType: "   " });
    assert.equal(parsed.success, false);
  });
});
