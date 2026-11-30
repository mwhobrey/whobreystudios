/**
 * NHTSA vPIC VIN decode. Free, no key.
 * https://vpic.nhtsa.dot.gov/api/
 * A browser GET with an Origin receives Access-Control-Allow-Origin: *.
 * There is no published daily cap; NHTSA asks that large batches run off-peak.
 */

export const VPIC_DECODE_URL = "https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues";
export const VPIC_TIMEOUT_MS = 8000;

export type VpicVehicle = {
  vin: string;
  year: string;
  make: string;
  model: string;
  bodyClass: string;
  errorText: string;
};

export type VpicDecodeResult =
  | { ok: true; vehicle: VpicVehicle }
  | { ok: false; message: string };

type VpicRow = {
  VIN?: string;
  ModelYear?: string;
  Make?: string;
  Model?: string;
  BodyClass?: string;
  ErrorCode?: string;
  ErrorText?: string;
};

export function parseVpicPayload(payload: unknown): VpicDecodeResult {
  const row = (payload as { Results?: VpicRow[] } | null)?.Results?.[0];
  if (!row) return { ok: false, message: "vPIC did not return a vehicle." };

  const make = row.Make?.trim() ?? "";
  const model = row.Model?.trim() ?? "";
  const year = row.ModelYear?.trim() ?? "";
  if (!make || !model) {
    const detail = row.ErrorText?.trim();
    return {
      ok: false,
      message: detail && !detail.startsWith("0 ") ? detail : "vPIC could not identify this VIN.",
    };
  }

  return {
    ok: true,
    vehicle: {
      vin: row.VIN?.trim() || "",
      year,
      make,
      model,
      bodyClass: row.BodyClass?.trim() ?? "",
      errorText: row.ErrorText?.trim() ?? "",
    },
  };
}

export async function decodeVinWithVpic(vin: string, timeoutMs = VPIC_TIMEOUT_MS): Promise<VpicDecodeResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${VPIC_DECODE_URL}/${encodeURIComponent(vin)}?format=json`, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      return { ok: false, message: "vPIC did not respond. Class sizes are still available." };
    }
    return parseVpicPayload(await response.json());
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return { ok: false, message: "The VIN lookup timed out. Class sizes are still available." };
    }
    return { ok: false, message: "The VIN lookup failed. Class sizes are still available." };
  } finally {
    clearTimeout(timer);
  }
}
