/** ISO 3779 check-digit transliteration. I, O, and Q are not valid VIN characters. */
const TRANSLITERATION: Record<string, number> = {
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
  J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9,
  S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
};

const WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2] as const;

export type VinValidation =
  | { ok: true; vin: string }
  | { ok: false; message: string };

export function normalizeVin(raw: string): string {
  return raw.replace(/[\s-]/g, "").toUpperCase();
}

function transliterate(char: string): number | null {
  if (char >= "0" && char <= "9") return Number(char);
  return TRANSLITERATION[char] ?? null;
}

/** Expected check digit for a 17-character VIN, or null when a character is illegal. */
export function vinCheckDigit(vin: string): string | null {
  if (vin.length !== 17) return null;
  let sum = 0;
  for (let index = 0; index < 17; index += 1) {
    const value = transliterate(vin[index] ?? "");
    if (value == null) return null;
    sum += value * WEIGHTS[index]!;
  }
  const remainder = sum % 11;
  return remainder === 10 ? "X" : String(remainder);
}

export function validateVin(raw: string): VinValidation {
  const vin = normalizeVin(raw);
  if (vin.length === 0) {
    return { ok: false, message: "Enter a 17-character VIN." };
  }
  if (vin.length !== 17) {
    return { ok: false, message: "A VIN is 17 characters." };
  }
  if (/[IOQ]/.test(vin)) {
    return { ok: false, message: "VINs do not use the letters I, O, or Q." };
  }
  if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) {
    return { ok: false, message: "Use only letters and numbers." };
  }
  const expected = vinCheckDigit(vin);
  if (expected == null || vin[8] !== expected) {
    return { ok: false, message: "That check digit does not match this VIN." };
  }
  return { ok: true, vin };
}
