import { z } from "zod";
import shipped from "./glass-data.json";
import { clampSizeToProduction } from "./geometry";

/**
 * Verified glass openings. See README.md in this folder.
 * The shipped file starts empty. Only entries with verified === true are exposed.
 */

export const GLASS_WINDOWS = [
  "windshield",
  "windshield_strip",
  "rear",
  "front_side_left",
  "front_side_right",
  "rear_side_left",
  "rear_side_right",
] as const;

export type GlassWindowId = (typeof GLASS_WINDOWS)[number];

const windowLabels: Record<GlassWindowId, string> = {
  windshield: "Windshield",
  windshield_strip: "Windshield strip",
  rear: "Rear window",
  front_side_left: "Front side, left",
  front_side_right: "Front side, right",
  rear_side_left: "Rear side, left",
  rear_side_right: "Rear side, right",
};

export function glassWindowLabel(id: GlassWindowId): string {
  return windowLabels[id];
}

const glassEntrySchema = z
  .object({
    year: z.number().int().optional(),
    yearFrom: z.number().int().optional(),
    yearTo: z.number().int().optional(),
    make: z.string().trim().min(1),
    model: z.string().trim().min(1),
    body: z.string().trim().min(1).optional(),
    bodyClass: z.string().trim().min(1).optional(),
    trim: z.string().trim().min(1).optional(),
    window: z.enum(GLASS_WINDOWS),
    widthIn: z.number().positive().finite(),
    heightIn: z.number().positive().finite(),
    source: z.string().trim().min(1),
    partNumber: z.string().trim().min(1).optional(),
    verified: z.boolean(),
  })
  .superRefine((entry, ctx) => {
    const from = entry.yearFrom ?? entry.year;
    const to = entry.yearTo ?? entry.year;
    if (from == null || to == null || from > to) {
      ctx.addIssue({ code: "custom", message: "year range is missing or reversed" });
    }
  });

export type GlassEntry = {
  yearFrom: number;
  yearTo: number;
  make: string;
  model: string;
  body: string | null;
  trim: string | null;
  window: GlassWindowId;
  widthIn: number;
  heightIn: number;
  source: string;
  partNumber: string | null;
  verified: true;
};

export type GlassQuery = {
  year: string | number;
  make: string;
  model: string;
  body?: string | null;
};

export const NO_VERIFIED_SIZE_NOTE =
  "No verified size for this vehicle yet. A typical class size is shown, and you can type your own.";

/** Shown when the canvas is using the vehicle-class opening, not a typed or verified size. */
export const CLASS_DEFAULT_NOTE = "Typical size for this vehicle class; measure for an exact fit.";

export type OpeningSourceKind = "typed" | "verified" | "class";

export type ResolvedOpening = {
  widthIn: number;
  heightIn: number;
  kind: OpeningSourceKind;
};

export type OpeningFields = {
  widthIn: string;
  heightIn: string;
  source: string | null;
  partNumber: string | null;
  /** True after the user types in a field. A later lookup will not clear those values. */
  edited: boolean;
};

export const EMPTY_OPENING: OpeningFields = {
  widthIn: "",
  heightIn: "",
  source: null,
  partNumber: null,
  edited: false,
};

function normalizeName(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function toEntry(raw: z.infer<typeof glassEntrySchema>): GlassEntry {
  const yearFrom = raw.yearFrom ?? raw.year!;
  const yearTo = raw.yearTo ?? raw.year!;
  return {
    yearFrom,
    yearTo,
    make: raw.make.trim(),
    model: raw.model.trim(),
    body: raw.body?.trim() || raw.bodyClass?.trim() || null,
    trim: raw.trim?.trim() || null,
    window: raw.window,
    widthIn: raw.widthIn,
    heightIn: raw.heightIn,
    source: raw.source.trim(),
    partNumber: raw.partNumber?.trim() || null,
    verified: true,
  };
}

/** Drop invalid rows and anything that is not verified. */
export function loadVerifiedGlass(data: unknown): GlassEntry[] {
  const rows = (data as { entries?: unknown } | null)?.entries;
  if (!Array.isArray(rows)) return [];
  const verified: GlassEntry[] = [];
  for (const row of rows) {
    const parsed = glassEntrySchema.safeParse(row);
    if (!parsed.success || !parsed.data.verified) continue;
    verified.push(toEntry(parsed.data));
  }
  return verified;
}

export const VERIFIED_GLASS: readonly GlassEntry[] = loadVerifiedGlass(shipped);

export function matchVerifiedGlass(entries: readonly GlassEntry[], query: GlassQuery): GlassEntry[] {
  const year = typeof query.year === "number" ? query.year : Number(query.year);
  if (!Number.isInteger(year)) return [];
  const make = normalizeName(query.make);
  const model = normalizeName(query.model);
  const body = query.body ? normalizeName(query.body) : "";
  if (!make || !model) return [];
  return entries.filter((entry) => {
    if (year < entry.yearFrom || year > entry.yearTo) return false;
    if (normalizeName(entry.make) !== make || normalizeName(entry.model) !== model) return false;
    if (entry.body && (!body || (!body.includes(normalizeName(entry.body)) && !normalizeName(entry.body).includes(body)))) {
      return false;
    }
    return true;
  });
}

export function fieldsFromVerified(entry: GlassEntry): OpeningFields {
  const sized = clampSizeToProduction(entry.widthIn, entry.heightIn, false);
  return {
    widthIn: String(sized.widthIn),
    heightIn: String(sized.heightIn),
    source: entry.source,
    partNumber: entry.partNumber,
    edited: false,
  };
}

export function editOpening(
  fields: OpeningFields,
  key: "widthIn" | "heightIn",
  value: string,
): OpeningFields {
  return { ...fields, [key]: value, edited: true };
}

/** A decode with no verified rows leaves a blank manual form, unless the user already typed a size. */
export function openingAfterDecode(fields: OpeningFields, matches: readonly GlassEntry[]): OpeningFields {
  if (matches.length > 0 || fields.edited) return fields;
  return { ...EMPTY_OPENING };
}

function positivePair(width: string, height: string): { widthIn: number; heightIn: number } | null {
  const widthIn = Number(width);
  const heightIn = Number(height);
  if (!Number.isFinite(widthIn) || !Number.isFinite(heightIn) || widthIn <= 0 || heightIn <= 0) return null;
  return { widthIn, heightIn };
}

/**
 * Typed width and height win. A verified row wins when the fields were filled
 * from it and not edited. Otherwise the class default is the opening.
 * A half-typed pair falls through so the canvas still has a size.
 */
export function resolveOpeningSize(
  fields: OpeningFields,
  classDefault: { widthIn: number; heightIn: number },
): ResolvedOpening {
  const typed = positivePair(fields.widthIn, fields.heightIn);
  if (fields.edited && typed) return { ...typed, kind: "typed" };
  if (!fields.edited && fields.source && typed) return { ...typed, kind: "verified" };
  return { widthIn: classDefault.widthIn, heightIn: classDefault.heightIn, kind: "class" };
}
