export type IntakeCategorySlug = "digital" | "3d-printing" | "vinyl" | "other";

export type IntakeCategory = {
  slug: IntakeCategorySlug;
  label: string;
  description: string;
  /** When true, the client must describe the project type on the details step. */
  requiresCustomType?: boolean;
};

export const INTAKE_CATEGORIES: IntakeCategory[] = [
  {
    slug: "digital",
    label: "Digital Graphics",
    description: "Logos, brand assets, social graphics, and web-ready artwork.",
  },
  {
    slug: "3d-printing",
    label: "3D Printing",
    description: "Custom prints, prototypes, and small-run production pieces.",
  },
  {
    slug: "vinyl",
    label: "Vinyl Decals",
    description: "Vehicle graphics, signage, labels, and cut vinyl applications.",
  },
  {
    slug: "other",
    label: "Something Else!",
    description: "Have a unique idea? Tell us what you have in mind.",
    requiresCustomType: true,
  },
];

export function getIntakeCategory(slug: string | null | undefined): IntakeCategory | null {
  if (!slug) return null;
  return INTAKE_CATEGORIES.find((c) => c.slug === slug) ?? null;
}

export function intakeDetailsHref(slug: IntakeCategorySlug, kind?: string): string {
  const base = `/projects/new/details?category=${slug}`;
  return kind ? `${base}&kind=${kind}` : base;
}

/**
 * Exact project-type labels for services removed from intake.
 * Compared after lowercasing and collapsing slash spacing, so
 * "Aerial Photography / Videography" and "aerial photo/video" both match.
 * This is not a database enum. `Project.projectType` stays a free-text
 * snapshot, and existing rows are left as stored.
 */
const RETIRED_INTAKE_PROJECT_TYPES = new Set([
  "photography",
  "aerial",
  "aerial photography",
  "aerial videography",
  "aerial photography/videography",
  "aerial photo/video",
  "drone",
  "drone photography",
  "drone videography",
  "drone photo/video",
]);

export const RETIRED_INTAKE_PROJECT_TYPE_MESSAGE =
  "That service is no longer available. Choose a different project type.";

export function normalizeIntakeProjectType(value: string): string {
  return value.trim().toLowerCase().replace(/\s*\/\s*/g, "/").replace(/\s+/g, " ");
}

export function isRetiredIntakeProjectType(value: string): boolean {
  return RETIRED_INTAKE_PROJECT_TYPES.has(normalizeIntakeProjectType(value));
}
