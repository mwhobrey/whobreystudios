import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { decodeVinWithVpic, parseVpicPayload } from "./vpic";

const realFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = realFetch;
});

describe("vPIC payload", () => {
  it("reads year, make, model, and body class", () => {
    const parsed = parseVpicPayload({
      Results: [
        {
          VIN: "1HGCM82633A004352",
          ModelYear: "2003",
          Make: "HONDA",
          Model: "Accord",
          BodyClass: "Coupe",
          ErrorCode: "0",
          ErrorText: "0 - VIN decoded clean. Check Digit (9th position) is correct",
        },
      ],
    });
    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      assert.equal(parsed.vehicle.make, "HONDA");
      assert.equal(parsed.vehicle.model, "Accord");
      assert.equal(parsed.vehicle.year, "2003");
      assert.equal(parsed.vehicle.bodyClass, "Coupe");
    }
  });

  it("fails closed when the decode has no make or model", () => {
    const parsed = parseVpicPayload({ Results: [{ ErrorText: "6 - Incomplete VIN" }] });
    assert.equal(parsed.ok, false);
  });

  it("reports a non-200 response without calling the network", async () => {
    globalThis.fetch = async () => new Response("nope", { status: 503 });
    const result = await decodeVinWithVpic("1HGCM82633A004352");
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.message, /did not respond/);
  });

  it("reports malformed JSON without calling the network", async () => {
    globalThis.fetch = async () => new Response("not-json", { status: 200 });
    const result = await decodeVinWithVpic("1HGCM82633A004352");
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.message, /lookup failed/);
  });

  it("reports a timeout when the request is aborted", async () => {
    globalThis.fetch = (_url, init) =>
      new Promise((_resolve, reject) => {
        const signal = init?.signal;
        if (signal?.aborted) {
          reject(new DOMException("The operation was aborted.", "AbortError"));
          return;
        }
        signal?.addEventListener("abort", () => {
          reject(new DOMException("The operation was aborted.", "AbortError"));
        });
      });
    const result = await decodeVinWithVpic("1HGCM82633A004352", 15);
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.message, /timed out/);
  });
});