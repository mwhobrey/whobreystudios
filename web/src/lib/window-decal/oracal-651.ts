import { z } from "zod";

/**
 * Approximate sRGB values published by ORAFOL for glossy ORACAL 651.
 * ORAFOL says these swatches may not be a 100% match of the material.
 * https://www.orafol.com/en/americas/products/oracal-651-intermediate-cal
 */
const swatchSchema = z.object({
  code: z.string().regex(/^\d{3}$/),
  name: z.string().trim().min(1),
  /** Approximate sRGB, not a measured vinyl chip. */
  hex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  approximate: z.literal(true),
});

export type OracalSwatch = z.infer<typeof swatchSchema>;

const swatchListSchema = z.array(swatchSchema).min(1).superRefine((rows, ctx) => {
  const seen = new Set<string>();
  rows.forEach((row, index) => {
    if (seen.has(row.code)) {
      ctx.addIssue({ code: "custom", message: `duplicate code ${row.code}`, path: [index, "code"] });
    }
    seen.add(row.code);
  });
});

function hex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

const RAW_SWATCHES = [
  { code: "010", name: "White", rgb: [230, 233, 238] },
  { code: "070", name: "Black", rgb: [13, 14, 17] },
  { code: "031", name: "Red", rgb: [176, 0, 13] },
  { code: "021", name: "Yellow", rgb: [254, 197, 0] },
  { code: "034", name: "Orange", rgb: [225, 81, 44] },
  { code: "057", name: "Traffic blue", rgb: [0, 64, 140] },
  { code: "051", name: "Gentian blue", rgb: [0, 70, 132] },
  { code: "067", name: "Blue", rgb: [0, 58, 121] },
  { code: "068", name: "Grass green", rgb: [0, 122, 66] },
  { code: "061", name: "Green", rgb: [0, 120, 75] },
  { code: "073", name: "Dark grey", rgb: [75, 76, 76] },
  { code: "090", name: "Silver grey", rgb: [104, 106, 109] },
  { code: "091", name: "Gold", rgb: [117, 98, 50] },
  { code: "020", name: "Golden yellow", rgb: [251, 170, 0] },
  { code: "032", name: "Light red", rgb: [201, 17, 0] },
  { code: "060", name: "Dark green", rgb: [0, 64, 40] },
] as const;

export function parseOracalSwatches(input: unknown) {
  return swatchListSchema.safeParse(input);
}

export const ORACAL_651_SWATCHES: readonly OracalSwatch[] = swatchListSchema.parse(
  RAW_SWATCHES.map((swatch) => ({
    code: swatch.code,
    name: swatch.name,
    hex: hex(swatch.rgb[0], swatch.rgb[1], swatch.rgb[2]),
    approximate: true as const,
  })),
);

export function swatchRgb(swatch: OracalSwatch): { r: number; g: number; b: number } {
  const hex = swatch.hex.slice(1);
  return {
    r: Number.parseInt(hex.slice(0, 2), 16),
    g: Number.parseInt(hex.slice(2, 4), 16),
    b: Number.parseInt(hex.slice(4, 6), 16),
  };
}
