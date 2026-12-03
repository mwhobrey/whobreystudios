import { authorizeProjectsFeed } from "@/lib/auth/bearer-secret";

/** List window is projects with `createdAt` strictly after `since`, newest first. */
export const FEED_FILTER = "createdAt > since";

export const FEED_DEFAULT_LIMIT = 50;
export const FEED_MAX_LIMIT = 100;

const PROJECT_ID = /^c[a-z0-9]{20,32}$/;
const ISO_8601 =
  /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?(Z|[+-]\d{2}:\d{2}))?$/;

export type FeedFileRecord = {
  originalName: string;
  sizeBytes: number;
  mimeType: string;
  createdAt: Date;
};

export type FeedProjectRecord = {
  id: string;
  fullName: string;
  businessName: string | null;
  phone: string;
  contactEmail: string;
  preferredContactMethod: string;
  projectType: string;
  serviceTypeId: string | null;
  serviceType: { name: string } | null;
  deadline: Date | null;
  notes: string | null;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  fileAssets: FeedFileRecord[];
};

export type FeedCursor = { createdAt: Date; id: string };

export type ProjectsFeedDeps = {
  listProjects: (args: {
    since: Date;
    limit: number;
    cursor: FeedCursor | null;
  }) => Promise<FeedProjectRecord[]>;
  getProject: (id: string) => Promise<FeedProjectRecord | null>;
};

export type FeedHttpResult = {
  status: number;
  body: unknown;
  headers: Record<string, string>;
};

const FEED_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store",
  Vary: "Authorization",
};

export function isProjectId(id: string): boolean {
  return PROJECT_ID.test(id);
}

/**
 * Accept a real calendar date, or a zoned ISO-8601 timestamp.
 * Date-only values are UTC midnight. Impossible dates (such as Feb 31) are rejected
 * even though `Date.parse` overflows them into the next month.
 */
export function parseSince(value: string): Date | null {
  const match = ISO_8601.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const calendar = new Date(Date.UTC(year, month - 1, day));
  if (
    calendar.getUTCFullYear() !== year ||
    calendar.getUTCMonth() + 1 !== month ||
    calendar.getUTCDate() !== day
  ) {
    return null;
  }

  const hasTime = match[4] != null;
  if (!hasTime) {
    return calendar;
  }

  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  if (hour > 23 || minute > 59 || second > 59) return null;
  const fractionMs = match[7] ? Number(match[7].padEnd(3, "0")) : 0;
  const zone = match[8] ?? "Z";
  let offsetMinutes = 0;
  if (zone !== "Z") {
    const sign = zone.startsWith("-") ? -1 : 1;
    const zoneHour = Number(zone.slice(1, 3));
    const zoneMinute = Number(zone.slice(4, 6));
    if (zoneHour > 23 || zoneMinute > 59) return null;
    offsetMinutes = sign * (zoneHour * 60 + zoneMinute);
  }

  const utcMs =
    Date.UTC(year, month - 1, day, hour, minute, second, fractionMs) - offsetMinutes * 60_000;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime()) || parsed.getTime() !== utcMs) return null;
  return parsed;
}

export function parseFeedLimit(value: string | null): number | null {
  if (value == null || value === "") return FEED_DEFAULT_LIMIT;
  if (!/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  if (parsed < 1 || parsed > FEED_MAX_LIMIT) return null;
  return parsed;
}

export function encodeFeedCursor(createdAt: Date, id: string): string {
  return Buffer.from(JSON.stringify({ t: createdAt.toISOString(), id }), "utf8").toString(
    "base64url",
  );
}

export function decodeFeedCursor(value: string): FeedCursor | null {
  if (value.length > 512) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object") return null;
  const record = raw as { t?: unknown; id?: unknown };
  if (typeof record.t !== "string" || typeof record.id !== "string") return null;
  if (!isProjectId(record.id)) return null;
  const createdAt = parseSince(record.t);
  if (!createdAt) return null;
  return { createdAt, id: record.id };
}

/**
 * Prisma filter for the feed. `createdAt > since` (not `updatedAt`).
 * A cursor continues backward from the last row of the previous page.
 */
export function feedListWhere(args: { since: Date; cursor: FeedCursor | null }) {
  const createdAfter = { createdAt: { gt: args.since } };
  if (!args.cursor) return createdAfter;
  return {
    AND: [
      createdAfter,
      {
        OR: [
          { createdAt: { lt: args.cursor.createdAt } },
          {
            AND: [{ createdAt: args.cursor.createdAt }, { id: { lt: args.cursor.id } }],
          },
        ],
      },
    ],
  };
}

export const FEED_ORDER_BY = [{ createdAt: "desc" as const }, { id: "desc" as const }];

export type FeedProjectJson = {
  id: string;
  name: string;
  business: string | null;
  phone: string;
  email: string;
  preferredContact: string;
  type: string;
  serviceTypeId: string | null;
  serviceTypeName: string | null;
  deadline: string | null;
  notes: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
  files: Array<{
    filename: string;
    size: number;
    mime: string;
    createdAt: string;
  }>;
};

/**
 * Signed download URLs are omitted. This repo stores bytes in R2/local disk and
 * has no S3 presigner; downloads stay on the session-gated file route.
 */
export function serializeFeedProject(row: FeedProjectRecord): FeedProjectJson {
  return {
    id: row.id,
    name: row.fullName,
    business: row.businessName,
    phone: row.phone,
    email: row.contactEmail,
    preferredContact: row.preferredContactMethod,
    type: row.projectType,
    serviceTypeId: row.serviceTypeId,
    serviceTypeName: row.serviceType?.name ?? null,
    deadline: row.deadline ? row.deadline.toISOString() : null,
    notes: row.notes,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    files: row.fileAssets.map((file) => ({
      filename: file.originalName,
      size: file.sizeBytes,
      mime: file.mimeType,
      createdAt: file.createdAt.toISOString(),
    })),
  };
}

function result(status: number, body: unknown): FeedHttpResult {
  return { status, body, headers: FEED_HEADERS };
}

function authorize(request: Request, token: string | undefined): FeedHttpResult | null {
  const auth = authorizeProjectsFeed(request, token);
  if (auth.ok) return null;
  return result(auth.status, { error: auth.error });
}

export async function handleProjectsFeedList(
  request: Request,
  deps: ProjectsFeedDeps,
  env: { projectsFeedToken: string | undefined } = {
    projectsFeedToken: process.env.PROJECTS_FEED_TOKEN,
  },
): Promise<FeedHttpResult> {
  const denied = authorize(request, env.projectsFeedToken);
  if (denied) return denied;

  const url = new URL(request.url);
  const sinceRaw = url.searchParams.get("since");
  if (sinceRaw == null || sinceRaw.trim() === "") {
    return result(400, { error: "since is required" });
  }
  const since = parseSince(sinceRaw.trim());
  if (!since) return result(400, { error: "Invalid since" });

  const limit = parseFeedLimit(url.searchParams.get("limit"));
  if (limit == null) return result(400, { error: "Invalid limit" });

  const cursorRaw = url.searchParams.get("cursor");
  let cursor: FeedCursor | null = null;
  if (cursorRaw != null && cursorRaw !== "") {
    cursor = decodeFeedCursor(cursorRaw);
    if (!cursor) return result(400, { error: "Invalid cursor" });
  }

  try {
    const rows = await deps.listProjects({ since, limit: limit + 1, cursor });
    const page = rows.slice(0, limit);
    const last = page.at(-1);
    const nextCursor =
      rows.length > limit && last ? encodeFeedCursor(last.createdAt, last.id) : null;
    return result(200, {
      filter: FEED_FILTER,
      since: since.toISOString(),
      limit,
      projects: page.map(serializeFeedProject),
      nextCursor,
    });
  } catch (error) {
    console.error("[projects-feed] list failed", {
      error: error instanceof Error ? error.name : "unknown_error",
    });
    return result(500, { error: "Internal error" });
  }
}

export async function handleProjectsFeedById(
  request: Request,
  id: string,
  deps: ProjectsFeedDeps,
  env: { projectsFeedToken: string | undefined } = {
    projectsFeedToken: process.env.PROJECTS_FEED_TOKEN,
  },
): Promise<FeedHttpResult> {
  const denied = authorize(request, env.projectsFeedToken);
  if (denied) return denied;
  if (!isProjectId(id)) return result(400, { error: "Invalid project id" });

  try {
    const project = await deps.getProject(id);
    if (!project) return result(404, { error: "Not found" });
    return result(200, serializeFeedProject(project));
  } catch (error) {
    console.error("[projects-feed] read failed", {
      error: error instanceof Error ? error.name : "unknown_error",
    });
    return result(500, { error: "Internal error" });
  }
}
