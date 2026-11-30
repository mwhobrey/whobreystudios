import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  PROJECTS_FEED_TOKEN_MIN_LENGTH,
  authorizeProjectsFeed,
  cronRequestAuthorized,
  secretsMatch,
} from "./bearer-secret";

const TOKEN = "a".repeat(48);

function request(authorization?: string): Request {
  const headers = new Headers();
  if (authorization !== undefined) headers.set("authorization", authorization);
  return new Request("https://demo.whobreystudios.llc/api/admin/projects", { headers });
}

describe("secretsMatch", () => {
  it("matches equal secrets and rejects different lengths and values", () => {
    assert.equal(secretsMatch(TOKEN, TOKEN), true);
    assert.equal(secretsMatch(TOKEN, `${TOKEN}x`), false);
    assert.equal(secretsMatch("short", TOKEN), false);
    assert.equal(secretsMatch(`${TOKEN.slice(0, -1)}b`, TOKEN), false);
  });
});

describe("authorizeProjectsFeed", () => {
  it("fails closed when the env var is unset", () => {
    const result = authorizeProjectsFeed(request(`Bearer ${TOKEN}`), undefined);
    assert.deepEqual(result, { ok: false, status: 503, error: "Projects feed is not configured" });
  });

  it("fails closed when the env var is empty or shorter than the minimum", () => {
    assert.equal(authorizeProjectsFeed(request(`Bearer ${TOKEN}`), "   ").ok, false);
    const short = "b".repeat(PROJECTS_FEED_TOKEN_MIN_LENGTH - 1);
    const result = authorizeProjectsFeed(request(`Bearer ${short}`), short);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.status, 503);
  });

  it("returns 401 when the token is missing", () => {
    const result = authorizeProjectsFeed(request(), TOKEN);
    assert.deepEqual(result, { ok: false, status: 401, error: "Unauthorized" });
  });

  it("returns 401 when the token is wrong", () => {
    const wrong = authorizeProjectsFeed(request(`Bearer ${"c".repeat(48)}`), TOKEN);
    const prefix = authorizeProjectsFeed(request("Bearer a"), TOKEN);
    const basic = authorizeProjectsFeed(request(`Basic ${TOKEN}`), TOKEN);
    assert.equal(wrong.ok, false);
    assert.equal(prefix.ok, false);
    assert.equal(basic.ok, false);
    if (!wrong.ok) assert.equal(wrong.status, 401);
  });

  it("accepts the correct bearer token", () => {
    assert.deepEqual(authorizeProjectsFeed(request(`Bearer ${TOKEN}`), TOKEN), { ok: true });
    assert.deepEqual(authorizeProjectsFeed(request(`Bearer   ${TOKEN}  `), `  ${TOKEN}  `), {
      ok: true,
    });
  });
});

describe("cronRequestAuthorized", () => {
  it("rejects an unset secret, a missing header, and a wrong token", () => {
    assert.equal(cronRequestAuthorized(request(`Bearer ${TOKEN}`), undefined), false);
    assert.equal(cronRequestAuthorized(request(`Bearer ${TOKEN}`), "  "), false);
    assert.equal(cronRequestAuthorized(request(), TOKEN), false);
    assert.equal(cronRequestAuthorized(request("Bearer nope"), TOKEN), false);
    assert.equal(cronRequestAuthorized(request(`Bearer ${TOKEN.slice(0, 10)}`), TOKEN), false);
  });

  it("accepts a bearer token that matches CRON_SECRET", () => {
    assert.equal(cronRequestAuthorized(request(`Bearer ${TOKEN}`), TOKEN), true);
  });
});
