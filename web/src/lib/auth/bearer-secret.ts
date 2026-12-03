import { createHash, timingSafeEqual } from "node:crypto";

/** Feed tokens shorter than this are treated as unset (fail closed). */
export const PROJECTS_FEED_TOKEN_MIN_LENGTH = 32;

const MAX_BEARER_LENGTH = 512;

/**
 * Compare two secrets without leaking the expected value through an early
 * length check. Both sides are hashed to equal-length digests, then compared
 * with `crypto.timingSafeEqual`.
 */
export function secretsMatch(provided: string, expected: string): boolean {
  const providedDigest = createHash("sha256").update(provided, "utf8").digest();
  const expectedDigest = createHash("sha256").update(expected, "utf8").digest();
  try {
    return timingSafeEqual(providedDigest, expectedDigest);
  } catch {
    return false;
  }
}

/** Bearer token from `Authorization`, or null when the header is missing or malformed. */
export function readBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) return null;
  const token = header.slice("Bearer ".length).trim();
  if (!token || token.length > MAX_BEARER_LENGTH || /\s/.test(token)) return null;
  return token;
}

export type ProjectsFeedAuth =
  | { ok: true }
  | { ok: false; status: 401 | 503; error: string };

/**
 * Token auth for the read-only projects feed.
 * Unset or too-short `PROJECTS_FEED_TOKEN` is a server misconfiguration (503).
 * Missing or wrong bearer is 401. There is no session fallback.
 */
export function authorizeProjectsFeed(
  request: Request,
  envValue: string | undefined,
): ProjectsFeedAuth {
  const expected = envValue?.trim() ?? "";
  if (expected.length < PROJECTS_FEED_TOKEN_MIN_LENGTH) {
    return { ok: false, status: 503, error: "Projects feed is not configured" };
  }
  const provided = readBearerToken(request);
  if (!provided || !secretsMatch(provided, expected)) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }
  return { ok: true };
}

/**
 * `CRON_SECRET` check for `/api/cron/email-outbox`.
 * Unset secret, missing bearer, or a mismatch all fail closed.
 */
export function cronRequestAuthorized(
  request: Request,
  envValue: string | undefined,
): boolean {
  const expected = envValue?.trim() ?? "";
  if (!expected) return false;
  const provided = readBearerToken(request);
  if (!provided) return false;
  return secretsMatch(provided, expected);
}
