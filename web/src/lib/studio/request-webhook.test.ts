import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
  STUDIO_REQUEST_DESCRIPTION_MAX,
  STUDIO_REQUEST_WEBHOOK_EVENT,
  resetStudioRequestWebhookForTests,
  scheduleStudioRequestWebhook,
  type StudioRequestWebhookSource,
} from "./request-webhook";

const PROJECT_ID = "clh3am4n00000qwer1234abcd";
const SECRET = "whsec_studio_test_secret_9f3a";
const QUERY_TOKEN = "QUERYTOKEN_should_not_leak";
const WEBHOOK_URL = `https://hooks.example.test/studio?sig=${QUERY_TOKEN}`;
const FILE_BYTES = "FILEBYTES_SHOULD_NOT_LEAK";
const FILE_NAME = "client-logo-final.pdf";
const PASSWORD = "hunter2-password";
const BUDGET_TEXT = "budget-4000-not-a-column";

const ENV_KEYS = [
  "STUDIO_REQUEST_WEBHOOK_URL",
  "STUDIO_REQUEST_WEBHOOK_SECRET",
  "AUTH_URL",
  "NEXTAUTH_URL",
  "NODE_ENV",
] as const;

type FetchCall = {
  url: string;
  method: string;
  headers: Headers;
  body: string;
  signal: AbortSignal | null | undefined;
};

let savedEnv: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>>;
let savedFetch: typeof fetch;
let savedTimeout: typeof AbortSignal.timeout;
let savedConsoleError: typeof console.error;
let logs: unknown[][];
let calls: FetchCall[];

function logText(): string {
  return JSON.stringify(logs);
}

function source(overrides: Partial<StudioRequestWebhookSource> = {}): StudioRequestWebhookSource & {
  budget: string;
  password: string;
  fileAssets: Array<{ originalName: string; bytes: string }>;
  attachments: Array<{ url: string }>;
} {
  return {
    id: PROJECT_ID,
    createdAt: new Date("2026-12-04T15:04:00.000Z"),
    fullName: "Ada Lovelace",
    contactEmail: "ada@example.com",
    phone: "555-0100",
    preferredContactMethod: "sms",
    projectType: "Logo & Brand Systems",
    deadline: new Date("2026-12-01T00:00:00.000Z"),
    notes: "Please include the engine.",
    budget: BUDGET_TEXT,
    password: PASSWORD,
    fileAssets: [{ originalName: FILE_NAME, bytes: FILE_BYTES }],
    attachments: [{ url: "https://files.example/secret-file" }],
    ...overrides,
  };
}

function installFetch(
  handler: (call: FetchCall) => Promise<Response> | Response,
): void {
  calls = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const call: FetchCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : "",
      signal: init?.signal,
    };
    calls.push(call);
    return handler(call);
  }) as typeof fetch;
}

function customerSave(project: StudioRequestWebhookSource) {
  const saved = { id: project.id, ok: true as const };
  let webhook: Promise<void> = Promise.resolve();
  scheduleStudioRequestWebhook(project, (task) => {
    webhook = task();
  });
  return { saved, webhook };
}

describe("studio request webhook", { concurrency: false }, () => {
  beforeEach(() => {
    savedEnv = {};
    for (const key of ENV_KEYS) savedEnv[key] = process.env[key];
    for (const key of ENV_KEYS) delete process.env[key];
    savedFetch = globalThis.fetch;
    savedTimeout = AbortSignal.timeout;
    savedConsoleError = console.error;
    logs = [];
    calls = [];
    console.error = (...args: unknown[]) => {
      logs.push(args);
    };
    resetStudioRequestWebhookForTests();
    process.env.AUTH_URL = "https://whobreystudios.com";
    process.env.STUDIO_REQUEST_WEBHOOK_URL = WEBHOOK_URL;
    process.env.STUDIO_REQUEST_WEBHOOK_SECRET = SECRET;
    installFetch(async () => new Response(null, { status: 204 }));
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      const value = savedEnv[key];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    globalThis.fetch = savedFetch;
    AbortSignal.timeout = savedTimeout;
    console.error = savedConsoleError;
    resetStudioRequestWebhookForTests();
  });

  it("posts the project.created payload and bearer token, with notes trimmed", async () => {
    const notes = `  ${"a".repeat(2500)}  `;
    const project = source({ notes });
    const { saved, webhook } = customerSave(project);
    assert.deepEqual(saved, { id: PROJECT_ID, ok: true });
    await webhook;

    assert.equal(calls.length, 1);
    const call = calls[0];
    assert.equal(call.method, "POST");
    assert.equal(call.url, WEBHOOK_URL);
    assert.equal(call.headers.get("authorization"), `Bearer ${SECRET}`);
    assert.equal(call.headers.get("content-type"), "application/json");
    assert.ok(call.signal);

    const description = "a".repeat(STUDIO_REQUEST_DESCRIPTION_MAX);
    assert.equal(description.length, 2000);
    const payload = JSON.parse(call.body) as Record<string, unknown>;
    assert.deepEqual(payload, {
      event: STUDIO_REQUEST_WEBHOOK_EVENT,
      id: PROJECT_ID,
      adminUrl: `https://whobreystudios.com/admin/projects/${PROJECT_ID}`,
      createdAt: "2026-12-04T15:04:00.000Z",
      customerName: "Ada Lovelace",
      email: "ada@example.com",
      phone: "555-0100",
      preferredContact: "sms",
      service: "Logo & Brand Systems",
      budget: null,
      deadline: "2026-12-01T00:00:00.000Z",
      description,
    });
    assert.equal(logs.length, 0);
  });

  it("carries no secret, query token, password, budget, or file data", async () => {
    const project = source({
      notes: `  ${"n".repeat(1990)}\n${"z".repeat(50)}  `,
    });
    const { webhook } = customerSave(project);
    await webhook;

    const body = calls[0].body;
    const payload = JSON.parse(body) as Record<string, unknown>;
    assert.equal(typeof payload.description, "string");
    assert.equal((payload.description as string).length, STUDIO_REQUEST_DESCRIPTION_MAX);
    assert.equal((payload.description as string).startsWith("n".repeat(1990)), true);

    for (const leaked of [SECRET, QUERY_TOKEN, PASSWORD, FILE_BYTES, FILE_NAME, BUDGET_TEXT, "fileAssets", "attachments", "password"]) {
      assert.equal(body.includes(leaked), false, leaked);
    }
    assert.equal("files" in payload, false);
    assert.equal("budget" in payload, true);
    assert.equal(payload.budget, null);
    assert.deepEqual(Object.keys(payload).sort(), [
      "adminUrl",
      "budget",
      "createdAt",
      "customerName",
      "deadline",
      "description",
      "email",
      "event",
      "id",
      "phone",
      "preferredContact",
      "service",
    ]);
  });

  it("uses null when the model has no value, and the same admin-url fallback as email", async () => {
    delete process.env.AUTH_URL;
    process.env.NEXTAUTH_URL = "https://studio.example/";
    const { webhook } = customerSave(
      source({
        fullName: null,
        contactEmail: null,
        phone: null,
        preferredContactMethod: null,
        projectType: null,
        deadline: null,
        notes: "   ",
      }),
    );
    await webhook;
    assert.deepEqual(JSON.parse(calls[0].body), {
      event: "project.created",
      id: PROJECT_ID,
      adminUrl: `https://studio.example/admin/projects/${PROJECT_ID}`,
      createdAt: "2026-12-04T15:04:00.000Z",
      customerName: null,
      email: null,
      phone: null,
      preferredContact: null,
      service: null,
      budget: null,
      deadline: null,
      description: null,
    });

    calls = [];
    delete process.env.NEXTAUTH_URL;
    const second = customerSave(source());
    await second.webhook;
    const fallback = JSON.parse(calls[0].body) as { adminUrl: string };
    assert.equal(fallback.adminUrl, `http://localhost:3000/admin/projects/${PROJECT_ID}`);
  });

  it("skips silently when either env var is unset or blank", async () => {
    const cases: Array<Record<string, string | undefined>> = [
      { STUDIO_REQUEST_WEBHOOK_URL: undefined, STUDIO_REQUEST_WEBHOOK_SECRET: SECRET },
      { STUDIO_REQUEST_WEBHOOK_URL: WEBHOOK_URL, STUDIO_REQUEST_WEBHOOK_SECRET: undefined },
      { STUDIO_REQUEST_WEBHOOK_URL: "  ", STUDIO_REQUEST_WEBHOOK_SECRET: SECRET },
      { STUDIO_REQUEST_WEBHOOK_URL: WEBHOOK_URL, STUDIO_REQUEST_WEBHOOK_SECRET: "  " },
      { STUDIO_REQUEST_WEBHOOK_URL: undefined, STUDIO_REQUEST_WEBHOOK_SECRET: undefined },
    ];

    for (const env of cases) {
      calls = [];
      logs = [];
      if (env.STUDIO_REQUEST_WEBHOOK_URL === undefined) delete process.env.STUDIO_REQUEST_WEBHOOK_URL;
      else process.env.STUDIO_REQUEST_WEBHOOK_URL = env.STUDIO_REQUEST_WEBHOOK_URL;
      if (env.STUDIO_REQUEST_WEBHOOK_SECRET === undefined) delete process.env.STUDIO_REQUEST_WEBHOOK_SECRET;
      else process.env.STUDIO_REQUEST_WEBHOOK_SECRET = env.STUDIO_REQUEST_WEBHOOK_SECRET;

      const { saved, webhook } = customerSave(source());
      await webhook;
      assert.deepEqual(saved, { id: PROJECT_ID, ok: true });
      assert.equal(calls.length, 0);
      assert.equal(logs.length, 0);
    }
  });

  it("skips a non-https url, allows http localhost only in development, and logs once", async () => {
    process.env.NODE_ENV = "production";
    process.env.STUDIO_REQUEST_WEBHOOK_URL = "http://127.0.0.1:8787/hook?sig=QUERYTOKEN_should_not_leak";
    const first = customerSave(source());
    await first.webhook;
    const second = customerSave(source());
    await second.webhook;
    assert.equal(calls.length, 0);
    assert.equal(logs.length, 1);
    assert.equal(logText().includes("url must be https"), true);
    assert.equal(logText().includes(QUERY_TOKEN), false);
    assert.equal(logText().includes(SECRET), false);
    assert.equal(logText().includes("127.0.0.1"), false);

    logs = [];
    calls = [];
    process.env.NODE_ENV = "development";
    process.env.STUDIO_REQUEST_WEBHOOK_URL = "http://127.0.0.1:8787/hook";
    const allowed = customerSave(source());
    await allowed.webhook;
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, "http://127.0.0.1:8787/hook");
    assert.equal(logs.length, 0);

    calls = [];
    process.env.STUDIO_REQUEST_WEBHOOK_URL = "http://hooks.example.test/hook";
    const publicHttp = customerSave(source());
    await publicHttp.webhook;
    assert.equal(calls.length, 0);
    assert.equal(logs.length, 0);
  });

  it("the saved request still succeeds when the webhook throws, times out, or returns 500", async () => {
    const notes = `notes ${SECRET} ${FILE_BYTES}`;
    const project = source({ notes: notes.padEnd(80, ".") });

    installFetch(async () => {
      const error = new TypeError(`connect failed ${SECRET} ${WEBHOOK_URL} ${FILE_BYTES}`);
      throw error;
    });
    const thrown = customerSave(project);
    assert.deepEqual(thrown.saved, { id: PROJECT_ID, ok: true });
    await thrown.webhook;
    assert.deepEqual(thrown.saved, { id: PROJECT_ID, ok: true });
    assert.equal(calls.length, 1);
    assert.equal(logText().includes("TypeError"), true);
    assert.equal(logText().includes(PROJECT_ID), true);
    assert.equal(logText().includes(SECRET), false);
    assert.equal(logText().includes(WEBHOOK_URL), false);
    assert.equal(logText().includes(FILE_BYTES), false);
    assert.equal(logText().includes("connect failed"), false);

    logs = [];
    calls = [];
    let timeoutMs: number | undefined;
    AbortSignal.timeout = ((ms: number) => {
      timeoutMs = ms;
      const controller = new AbortController();
      queueMicrotask(() => {
        controller.abort(new DOMException("The operation was aborted due to timeout", "TimeoutError"));
      });
      return controller.signal;
    }) as typeof AbortSignal.timeout;
    installFetch(
      (_call) =>
        new Promise((_resolve, reject) => {
          const signal = _call.signal;
          const fail = () => {
            const reason = signal?.reason;
            reject(reason instanceof Error ? reason : new DOMException("timed out", "TimeoutError"));
          };
          if (!signal) {
            reject(new Error("missing abort signal"));
            return;
          }
          if (signal.aborted) fail();
          else signal.addEventListener("abort", fail, { once: true });
        }),
    );
    const timedOut = customerSave(project);
    assert.deepEqual(timedOut.saved, { id: PROJECT_ID, ok: true });
    await timedOut.webhook;
    assert.deepEqual(timedOut.saved, { id: PROJECT_ID, ok: true });
    assert.equal(calls.length, 1);
    assert.equal(timeoutMs, 5000);
    assert.match(logText(), /TimeoutError|AbortError/);
    assert.equal(logText().includes(PROJECT_ID), true);
    assert.equal(logText().includes(SECRET), false);
    assert.equal(logText().includes(QUERY_TOKEN), false);

    logs = [];
    calls = [];
    AbortSignal.timeout = savedTimeout;
    installFetch(
      async () => new Response(`boom ${SECRET} ${FILE_NAME} ${project.notes}`, { status: 500 }),
    );
    const failed = customerSave(project);
    assert.deepEqual(failed.saved, { id: PROJECT_ID, ok: true });
    await failed.webhook;
    assert.deepEqual(failed.saved, { id: PROJECT_ID, ok: true });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].headers.get("authorization"), `Bearer ${SECRET}`);
    assert.match(logText(), /"reason":"500"/);
    assert.equal(logText().includes(PROJECT_ID), true);
    assert.equal(logText().includes(SECRET), false);
    assert.equal(logText().includes(FILE_NAME), false);
    assert.equal(logText().includes("boom"), false);
    assert.equal(logText().includes(QUERY_TOKEN), false);
  });

  it("does not throw into the caller when after() is outside a request", () => {
    let fetched = false;
    globalThis.fetch = (async () => {
      fetched = true;
      return new Response(null, { status: 204 });
    }) as typeof fetch;

    const saved = { id: PROJECT_ID, ok: true as const };
    assert.doesNotThrow(() => {
      scheduleStudioRequestWebhook(source());
    });
    assert.deepEqual(saved, { id: PROJECT_ID, ok: true });
    assert.equal(fetched, false);
    assert.equal(logText().includes(PROJECT_ID), true);
    assert.equal(logText().includes("Error"), true);
    assert.equal(logText().includes("nextjs.org"), false);
    assert.equal(logText().includes("request scope"), false);
    assert.equal(logText().includes(SECRET), false);
    assert.equal(logText().includes(QUERY_TOKEN), false);
  });

  it("schedules from the single insert helper, after retired categories are rejected", () => {
    const srcRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
    const projects = readFileSync(path.join(srcRoot, "lib/data/projects.ts"), "utf8");
    const retired = projects.indexOf("RETIRED_INTAKE_CATEGORY");
    const create = projects.indexOf("project.create(");
    const schedule = projects.indexOf("scheduleStudioRequestWebhook(");
    assert.ok(retired !== -1 && retired < create);
    assert.ok(create !== -1 && create < schedule);

    const callers = [
      "app/api/projects/route.ts",
      "app/portal/projects/new/actions.ts",
      "app/request/actions.ts",
    ];
    for (const relative of callers) {
      const text = readFileSync(path.join(srcRoot, relative), "utf8");
      assert.equal(text.includes("insertProject("), true, relative);
      assert.equal(text.includes("scheduleStudioRequestWebhook"), false, relative);
    }

    const webhookSource = readFileSync(path.join(srcRoot, "lib/studio/request-webhook.ts"), "utf8");
    assert.match(webhookSource, /import \{ after \} from "next\/server"/);
    assert.match(webhookSource, /after\(task\)/);
    assert.match(webhookSource, /AbortSignal\.timeout\(WEBHOOK_TIMEOUT_MS\)/);
    assert.equal(webhookSource.includes("5000"), true);

    const creates: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (entry.name === "generated") continue;
          walk(full);
          continue;
        }
        if (!entry.name.endsWith(".ts") && !entry.name.endsWith(".tsx")) continue;
        if (entry.name.endsWith(".test.ts")) continue;
        const text = readFileSync(full, "utf8");
        if (text.includes("project.create(")) creates.push(path.relative(srcRoot, full));
      }
    };
    walk(srcRoot);
    assert.deepEqual(creates, [path.join("lib", "data", "projects.ts")]);
  });
});
