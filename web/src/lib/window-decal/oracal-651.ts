import { z } from "zod";

/**
 * ORACAL 651 sample colors, in the order ORAFOL Americas publishes them.
 * Every sRGB triple on that page is labeled there as a sample, and ORAFOL
 * says the colors may not be a 100% match of the material. Hex values here
 * are those published samples, marked approximate.
 * https://www.orafol.com/en/americas/products/oracal-651-intermediate-cal
 */
const swatchSchema = z.object({
  code: z.string().regex(/^\d{3}M?$/),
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

/** Official chart order. Names match the ORAFOL sample list, including gloss-only notes. */
const RAW_SWATCHES = [
  { code: "000", name: "transparent", rgb: [218, 217, 225] },
  { code: "010", name: "white", rgb: [230, 233, 238] },
  { code: "010M", name: "matte white", rgb: [230, 233, 238] },
  { code: "020", name: "golden yellow", rgb: [251, 170, 0] },
  { code: "019", name: "signal yellow", rgb: [230, 167, 0] },
  { code: "021", name: "yellow", rgb: [254, 197, 0] },
  { code: "022", name: "light yellow", rgb: [242, 202, 0] },
  { code: "022M", name: "matte light yellow", rgb: [242, 202, 0] },
  { code: "025", name: "brimstone yellow", rgb: [242, 226, 16] },
  { code: "026", name: "purple red (gloss only)", rgb: [94, 5, 14] },
  { code: "312", name: "burgundy (gloss only)", rgb: [111, 0, 14] },
  { code: "312M", name: "matte burgundy", rgb: [111, 0, 14] },
  { code: "030", name: "dark red", rgb: [144, 14, 22] },
  { code: "031", name: "red", rgb: [176, 0, 13] },
  { code: "031M", name: "matte red", rgb: [176, 0, 13] },
  { code: "032", name: "light red", rgb: [201, 17, 0] },
  { code: "034", name: "orange", rgb: [225, 81, 44] },
  { code: "034M", name: "matte orange", rgb: [225, 81, 44] },
  { code: "047", name: "orange red", rgb: [211, 49, 0] },
  { code: "036", name: "light orange", rgb: [234, 103, 0] },
  { code: "035", name: "pastel orange", rgb: [252, 108, 0] },
  { code: "341", name: "coral", rgb: [248, 136, 115] },
  { code: "404", name: "purple", rgb: [65, 39, 115] },
  { code: "040", name: "violet", rgb: [93, 44, 104] },
  { code: "040M", name: "matte violet", rgb: [93, 44, 104] },
  { code: "043", name: "lavender", rgb: [119, 94, 160] },
  { code: "042", name: "lilac", rgb: [184, 147, 188] },
  { code: "041", name: "pink", rgb: [194, 43, 107] },
  { code: "041M", name: "matte pink", rgb: [194, 43, 107] },
  { code: "045", name: "soft pink", rgb: [237, 132, 182] },
  { code: "045M", name: "matte soft pink", rgb: [237, 132, 182] },
  { code: "562", name: "deep sea blue", rgb: [19, 30, 58] },
  { code: "518", name: "steel blue", rgb: [19, 19, 62] },
  { code: "050", name: "dark blue", rgb: [27, 46, 93] },
  { code: "050M", name: "matte dark blue", rgb: [27, 46, 93] },
  { code: "065", name: "cobalt blue", rgb: [18, 34, 108] },
  { code: "049", name: "king blue", rgb: [21, 42, 120] },
  { code: "086", name: "brilliant blue", rgb: [25, 48, 171] },
  { code: "067", name: "blue", rgb: [0, 58, 121] },
  { code: "057", name: "traffic blue", rgb: [0, 64, 140] },
  { code: "051", name: "gentian blue", rgb: [0, 70, 132] },
  { code: "098", name: "gentian", rgb: [0, 80, 162] },
  { code: "052", name: "azure blue", rgb: [0, 93, 171] },
  { code: "084", name: "sky blue", rgb: [0, 117, 187] },
  { code: "084M", name: "matte sky blue", rgb: [0, 117, 187] },
  { code: "053", name: "light blue", rgb: [0, 137, 195] },
  { code: "056", name: "ice blue", rgb: [61, 161, 210] },
  { code: "066", name: "turquoise blue", rgb: [0, 129, 140] },
  { code: "054", name: "turquoise", rgb: [0, 155, 151] },
  { code: "054M", name: "matte turquoise", rgb: [0, 155, 151] },
  { code: "055", name: "mint", rgb: [95, 205, 183] },
  { code: "060", name: "dark green", rgb: [0, 64, 40] },
  { code: "613", name: "forest green", rgb: [0, 82, 54] },
  { code: "061", name: "green", rgb: [0, 120, 75] },
  { code: "061M", name: "matte green", rgb: [0, 120, 75] },
  { code: "068", name: "grass green", rgb: [0, 122, 66] },
  { code: "062", name: "light green", rgb: [0, 135, 60] },
  { code: "064", name: "yellow green", rgb: [40, 153, 1] },
  { code: "063", name: "lime-tree green", rgb: [106, 167, 45] },
  { code: "080", name: "brown", rgb: [67, 47, 30] },
  { code: "080M", name: "matte brown", rgb: [67, 47, 30] },
  { code: "083", name: "nut brown", rgb: [175, 89, 31] },
  { code: "824", name: "imitation gold", rgb: [210, 151, 47] },
  { code: "081", name: "light brown", rgb: [168, 136, 92] },
  { code: "082", name: "beige", rgb: [206, 192, 159] },
  { code: "023", name: "cream (gloss only)", rgb: [235, 212, 148] },
  { code: "070", name: "black", rgb: [13, 14, 17] },
  { code: "070M", name: "matte black", rgb: [35, 31, 32] },
  { code: "073", name: "dark grey", rgb: [75, 76, 76] },
  { code: "073M", name: "matte dark grey", rgb: [75, 76, 76] },
  { code: "071", name: "grey", rgb: [117, 125, 124] },
  { code: "071M", name: "matte grey", rgb: [117, 125, 124] },
  { code: "076", name: "telegrey", rgb: [129, 134, 137] },
  { code: "074", name: "middle grey", rgb: [138, 143, 139] },
  { code: "072", name: "light grey", rgb: [191, 194, 192] },
  { code: "090", name: "silver grey", rgb: [104, 106, 109] },
  { code: "090M", name: "matte silver grey metallic", rgb: [104, 106, 109] },
  { code: "091", name: "gold", rgb: [117, 98, 50] },
  { code: "091M", name: "matte gold metallic", rgb: [117, 98, 50] },
  { code: "092", name: "copper", rgb: [107, 65, 29] },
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
  const value = swatch.hex.slice(1);
  return {
    r: Number.parseInt(value.slice(0, 2), 16),
    g: Number.parseInt(value.slice(2, 4), 16),
    b: Number.parseInt(value.slice(4, 6), 16),
  };
}
