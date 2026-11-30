import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  FEED_FILTER,
  decodeFeedCursor,
  feedListWhere,
  handleProjectsFeedById,
  handleProjectsFeedList,
  type FeedProjectRecord,
  type ProjectsFeedDeps,
} from "./projects-feed";

const TOKEN = "feed-token-".padEnd(48, "x");
const PROJECT_ID = `c${"a".repeat(24)}`;

function request(path: string, authorization?: string): Request {
  const headers = new Headers();
  if (authorization !== undefined) headers.set("authorization", authorization);
  return new Request(`https://demo.whobreystudios.llc${path}`, { headers });
}

function authed(path: string): Request {
  return request(path, `Bearer ${TOKEN}`);
}

function record(overrides: Partial<FeedProjectRecord> = {}): FeedProjectRecord {
  const createdAt = overrides.createdAt ?? new Date("2026-11-27T18:00:00.000Z");
  return {
    id: PROJECT_ID,
    fullName: "Ada Lovelace",
    businessName: "Analytical Engines",
    phone: "555-0100",
    contactEmail: "ada@example.com",
    preferredContactMethod: "email",
    projectType: "Logo & Brand Systems",
    serviceTypeId: `c${"b".repeat(24)}`,
    serviceType: { name: "Logo & Brand Systems" },
    deadline: new Date("2026-12-01T00:00:00.000Z"),
    notes: "A mark for the engine",
    status: "new_request",
    createdAt,
    updatedAt: new Date("2026-11-27T18:05:00.000Z"),
    fileAssets: [
      {
        originalName: "sketch.png",
        sizeBytes: 2048,
        mimeType: "image/png",
        createdAt,
      },
    ],
    ...overrides,
  };
}

function deps(partial: Partial<ProjectsFeedDeps> = {}): ProjectsFeedDeps & {
  listCalls: number;
  getCalls: number;
} {
  const state = { listCalls: 0, getCalls: 0 };
  return {
    get listCalls() {
      return state.listCalls;
    },
    get getCalls() {
      return state.getCalls;
    },
    async listProjects(args) {
      state.listCalls += 1;
      return (await partial.listProjects?.(args)) ?? [];
    },
    async getProject(id) {
      state.getCalls += 1;
      return (await partial.getProject?.(id)) ?? null;
    },
  };
}

describe("projects feed auth", () => {
  it("returns 401 when the token is missing", async () => {
    const store = deps();
    const result = await handleProjectsFeedList(
      request("/api/admin/projects?since=2026-11-01T00:00:00Z"),
      store,
      { projectsFeedToken: TOKEN },
    );
    assert.equal(result.status, 401);
    assert.deepEqual(result.body, { error: "Unauthorized" });
    assert.equal(result.headers["Cache-Control"], "no-store");
    assert.equal(result.headers["Access-Control-Allow-Origin"], undefined);
    assert.equal(store.listCalls, 0);
  });

  it("returns 401 when the token is wrong", async () => {
    const store = deps();
    const result = await handleProjectsFeedById(
      request(`/api/admin/projects/${PROJECT_ID}`, "Bearer not-the-token"),
      PROJECT_ID,
      store,
      { projectsFeedToken: TOKEN },
    );
    assert.equal(result.status, 401);
    assert.equal(store.getCalls, 0);
  });

  it("returns 503 when the env var is unset or too short", async () => {
    const unset = await handleProjectsFeedList(authed("/api/admin/projects?since=2026-11-01T00:00:00Z"), deps(), {
      projectsFeedToken: undefined,
    });
    const short = await handleProjectsFeedList(authed("/api/admin/projects?since=2026-11-01T00:00:00Z"), deps(), {
      projectsFeedToken: "too-short",
    });
    assert.equal(unset.status, 503);
    assert.equal(short.status, 503);
    assert.deepEqual(unset.body, { error: "Projects feed is not configured" });
  });

  it("accepts the correct token and still rejects a bad since", async () => {
    const store = deps();
    const result = await handleProjectsFeedList(authed("/api/admin/projects?since=not-a-date"), store, {
      projectsFeedToken: TOKEN,
    });
    assert.equal(result.status, 400);
    assert.deepEqual(result.body, { error: "Invalid since" });
    assert.equal(store.listCalls, 0);
    assert.equal(result.headers["Cache-Control"], "no-store");
  });
});

describe("projects feed input validation", () => {
  const env = { projectsFeedToken: TOKEN };

  it("requires since and rejects impossible or non-ISO values", async () => {
    const missing = await handleProjectsFeedList(authed("/api/admin/projects"), deps(), env);
    const prose = await handleProjectsFeedList(
      authed("/api/admin/projects?since=November%2027,%202026"),
      deps(),
      env,
    );
    const overflow = await handleProjectsFeedList(
      authed("/api/admin/projects?since=2026-02-31T00:00:00Z"),
      deps(),
      env,
    );
    const noZone = await handleProjectsFeedList(
      authed("/api/admin/projects?since=2026-11-27T00:00:00"),
      deps(),
      env,
    );
    assert.equal(missing.status, 400);
    assert.equal(prose.status, 400);
    assert.equal(overflow.status, 400);
    assert.equal(noZone.status, 400);
  });

  it("rejects a bad limit or cursor", async () => {
    const limit = await handleProjectsFeedList(
      authed("/api/admin/projects?since=2026-11-01T00:00:00Z&limit=0"),
      deps(),
      env,
    );
    const cursor = await handleProjectsFeedList(
      authed("/api/admin/projects?since=2026-11-01T00:00:00Z&cursor=%%%"),
      deps(),
      env,
    );
    assert.equal(limit.status, 400);
    assert.equal(cursor.status, 400);
  });

  it("returns 400 for a bad id and 404 when the id is well formed but missing", async () => {
    const bad = await handleProjectsFeedById(authed("/api/admin/projects/not-an-id"), "not-an-id", deps(), env);
    const missing = await handleProjectsFeedById(
      authed(`/api/admin/projects/${PROJECT_ID}`),
      PROJECT_ID,
      deps(),
      env,
    );
    assert.equal(bad.status, 400);
    assert.deepEqual(bad.body, { error: "Invalid project id" });
    assert.equal(missing.status, 404);
    assert.deepEqual(missing.body, { error: "Not found" });
  });
});

describe("projects feed response", () => {
  const env = { projectsFeedToken: TOKEN };

  it("lists projects created after since, newest first, with a cursor", async () => {
    const older = record({
      id: `c${"c".repeat(24)}`,
      createdAt: new Date("2026-11-27T12:00:00.000Z"),
      fullName: "Older",
    });
    const newer = record({
      id: `c${"d".repeat(24)}`,
      createdAt: new Date("2026-11-28T12:00:00.000Z"),
      fullName: "Newer",
    });
    const third = record({
      id: `c${"e".repeat(24)}`,
      createdAt: new Date("2026-11-26T12:00:00.000Z"),
    });
    let seenLimit = 0;
    const store = deps({
      async listProjects(args) {
        seenLimit = args.limit;
        assert.equal(args.since.toISOString(), "2026-11-01T00:00:00.000Z");
        assert.equal(args.cursor, null);
        return [newer, older, third];
      },
    });

    const result = await handleProjectsFeedList(
      authed("/api/admin/projects?since=2026-11-01T00:00:00Z&limit=2"),
      store,
      env,
    );
    assert.equal(result.status, 200);
    assert.equal(seenLimit, 3);
    const body = result.body as {
      filter: string;
      since: string;
      limit: number;
      projects: Array<Record<string, unknown>>;
      nextCursor: string | null;
    };
    assert.equal(body.filter, FEED_FILTER);
    assert.equal(body.filter, "createdAt > since");
    assert.equal(body.limit, 2);
    assert.equal(body.projects.length, 2);
    assert.equal(body.projects[0]?.name, "Newer");
    assert.equal(body.projects[1]?.name, "Older");
    assert.ok(body.nextCursor);
    const cursor = decodeFeedCursor(body.nextCursor ?? "");
    assert.equal(cursor?.id, older.id);
    assert.equal(result.headers["Cache-Control"], "no-store");
    assert.equal("Access-Control-Allow-Origin" in result.headers, false);
  });

  it("returns the project shape without storage keys or download URLs", async () => {
    const row = record({
      notes: "line\n<script>alert(1)</script>",
      businessName: null,
    });
    const result = await handleProjectsFeedById(authed(`/api/admin/projects/${row.id}`), row.id, deps({
      async getProject() {
        return row;
      },
    }), env);

    assert.equal(result.status, 200);
    const body = result.body as Record<string, unknown>;
    assert.deepEqual(Object.keys(body).sort(), [
      "business",
      "createdAt",
      "deadline",
      "email",
      "files",
      "id",
      "name",
      "notes",
      "phone",
      "preferredContact",
      "serviceTypeId",
      "serviceTypeName",
      "status",
      "type",
      "updatedAt",
    ]);
    assert.equal(body.name, "Ada Lovelace");
    assert.equal(body.business, null);
    assert.equal(body.email, "ada@example.com");
    assert.equal(body.phone, "555-0100");
    assert.equal(body.preferredContact, "email");
    assert.equal(body.type, "Logo & Brand Systems");
    assert.equal(body.serviceTypeName, "Logo & Brand Systems");
    assert.equal(body.status, "new_request");
    assert.equal(body.deadline, "2026-12-01T00:00:00.000Z");
    assert.equal(body.createdAt, "2026-11-27T18:00:00.000Z");
    assert.equal(body.notes, "line\n<script>alert(1)</script>");
    assert.equal("downloadUrl" in body, false);
    assert.equal("storageKey" in body, false);

    const files = body.files as Array<Record<string, unknown>>;
    assert.equal(files.length, 1);
    assert.deepEqual(Object.keys(files[0] ?? {}).sort(), ["createdAt", "filename", "mime", "size"]);
    assert.equal(files[0]?.filename, "sketch.png");
    assert.equal(files[0]?.size, 2048);
    assert.equal(files[0]?.mime, "image/png");
    assert.equal("downloadUrl" in (files[0] ?? {}), false);
  });

  it("filters on createdAt after since, not updatedAt", () => {
    const since = new Date("2026-11-01T00:00:00.000Z");
    const where = feedListWhere({ since, cursor: null });
    assert.deepEqual(where, { createdAt: { gt: since } });
    assert.equal(JSON.stringify(where).includes("updatedAt"), false);
  });
});
