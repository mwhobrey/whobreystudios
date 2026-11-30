/**
 * Per-model window openings.
 *
 * TODO: Do not invent glass dimensions. NHTSA vPIC decodes year, make, model,
 * and body class, and it does not publish window or glass sizes. National Auto
 * Glass Specifications (Mitchell), distributor catalogs such as Merhein, and
 * tint-pattern libraries (XPEL, 3M, and similar) are licensed or require an
 * account. Until a citable measurement exists for a nameplate, this table
 * stays empty and the designer uses the class approximations in vehicles.ts.
 *
 * COMMON_US_MODELS is the nameplate list to fill first. It is not a licensed
 * sales ranking and it carries no dimensions.
 */

export type GlassConfidence = "catalog" | "measured" | "owner-confirmed";

export type ModelWindowSize = {
  /** Matches a window id on the class vehicle (windshield, rear, driver, ...). */
  id: string;
  widthIn: number;
  heightIn: number;
};

export type ModelGlassRecord = {
  id: string;
  yearStart: number;
  yearEnd: number;
  make: string;
  model: string;
  /** Optional vPIC BodyClass substring. Omit to match any body of this nameplate. */
  bodyClass?: string;
  windows: readonly ModelWindowSize[];
  source: string;
  sourceUrl: string;
  confidence: GlassConfidence;
};

export const COMMON_US_MODELS = [
  { make: "Ford", model: "F-150" },
  { make: "Chevrolet", model: "Silverado" },
  { make: "Ram", model: "1500" },
  { make: "Toyota", model: "RAV4" },
  { make: "Honda", model: "CR-V" },
  { make: "Toyota", model: "Camry" },
  { make: "Toyota", model: "Tacoma" },
  { make: "GMC", model: "Sierra" },
  { make: "Chevrolet", model: "Equinox" },
  { make: "Toyota", model: "Corolla" },
  { make: "Honda", model: "Civic" },
  { make: "Honda", model: "Accord" },
  { make: "Ford", model: "Explorer" },
  { make: "Nissan", model: "Rogue" },
  { make: "Jeep", model: "Grand Cherokee" },
  { make: "Hyundai", model: "Tucson" },
  { make: "Subaru", model: "Forester" },
  { make: "Chevrolet", model: "Trax" },
] as const;

export const MODEL_GLASS_TABLE: readonly ModelGlassRecord[] = [];

export type ClassVehicleId = "sedan" | "suv" | "truck" | "hatchback" | "van";

export function classIdForBody(bodyClass: string): ClassVehicleId | null {
  const body = bodyClass.toLowerCase();
  if (!body) return null;
  if (body.includes("pickup") || body.includes("truck")) return "truck";
  if (body.includes("van")) return "van";
  if (body.includes("hatchback") || body.includes("liftback")) return "hatchback";
  if (
    body.includes("sport utility") ||
    body.includes("suv") ||
    body.includes("crossover") ||
    body.includes("multi-purpose") ||
    body.includes("multipurpose")
  ) {
    return "suv";
  }
  if (body.includes("sedan") || body.includes("saloon") || body.includes("coupe")) return "sedan";
  return null;
}

function sameName(left: string, right: string): boolean {
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}

export function lookupModelGlass(input: {
  year: string;
  make: string;
  model: string;
  bodyClass?: string;
}): ModelGlassRecord | null {
  const year = Number(input.year);
  if (!Number.isInteger(year)) return null;
  const body = input.bodyClass?.toLowerCase() ?? "";
  return (
    MODEL_GLASS_TABLE.find((record) => {
      if (year < record.yearStart || year > record.yearEnd) return false;
      if (!sameName(record.make, input.make) || !sameName(record.model, input.model)) return false;
      if (record.bodyClass && !body.includes(record.bodyClass.toLowerCase())) return false;
      return record.windows.length > 0;
    }) ?? null
  );
}
