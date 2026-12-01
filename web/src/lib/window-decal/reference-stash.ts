/** sessionStorage key for a downscaled reference handed to the existing intake form. */
export const REFERENCE_STORAGE_KEY = "whobrey.window-decal.reference.v1";

/** Character cap for the stored data URL, about 2 MB. */
export const REFERENCE_MAX_CHARS = 2 * 1024 * 1024;

const DATA_URL = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/=\s]+)$/;

export type StashedReference = {
  filename: string;
  dataUrl: string;
};

function safeFilename(name: string, mime: "image/jpeg" | "image/png"): string {
  const cleaned = name.replace(/[^\w.\- ]+/g, "").trim().slice(0, 80);
  const fallback = mime === "image/png" ? "window-decal-reference.png" : "window-decal-reference.jpg";
  if (!cleaned) return fallback;
  if (/\.(jpe?g|png)$/i.test(cleaned)) return cleaned;
  return `${cleaned}${mime === "image/png" ? ".png" : ".jpg"}`;
}

/**
 * Turn a stashed data URL into a File the existing intake attachment list can hold.
 * Rejects anything that is not a JPEG or PNG data URL, or that is over the size cap.
 */
export function fileFromStashedReference(value: StashedReference): File | null {
  if (typeof value.dataUrl !== "string" || value.dataUrl.length > REFERENCE_MAX_CHARS) return null;
  const match = DATA_URL.exec(value.dataUrl);
  if (!match) return null;
  const mime = match[1] === "png" ? "image/png" : "image/jpeg";
  let binary: string;
  try {
    binary = atob(match[2]!.replace(/\s/g, ""));
  } catch {
    return null;
  }
  if (binary.length === 0 || binary.length > 1_500_000) return null;
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new File([bytes], safeFilename(value.filename, mime), { type: mime });
}

export function readStashedReference(): StashedReference | null {
  try {
    const raw = sessionStorage.getItem(REFERENCE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { filename?: unknown; dataUrl?: unknown };
    if (typeof parsed.filename !== "string" || typeof parsed.dataUrl !== "string") return null;
    const file = fileFromStashedReference({ filename: parsed.filename, dataUrl: parsed.dataUrl });
    if (!file) return null;
    return { filename: file.name, dataUrl: parsed.dataUrl };
  } catch {
    return null;
  }
}

export function writeStashedReference(value: StashedReference): boolean {
  if (!fileFromStashedReference(value)) return false;
  try {
    sessionStorage.setItem(
      REFERENCE_STORAGE_KEY,
      JSON.stringify({ filename: value.filename, dataUrl: value.dataUrl }),
    );
    return true;
  } catch {
    return false;
  }
}

export function clearStashedReference(): void {
  try {
    sessionStorage.removeItem(REFERENCE_STORAGE_KEY);
  } catch {
    // Private mode can refuse storage. The form simply has no prefilled file.
  }
}
