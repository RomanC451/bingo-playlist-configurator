import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readJsonResponse } from "./read-json-response.ts";

describe("readJsonResponse", () => {
  it("returns an empty object for an empty body", async () => {
    const parsed = await readJsonResponse(new Response(""));
    assert.deepEqual(parsed, {});
  });

  it("parses json and rejects a failed non-json response", async () => {
    const parsed = await readJsonResponse<{ ok: boolean }>(
      new Response(JSON.stringify({ ok: true })),
    );
    assert.equal(parsed.ok, true);
    await assert.rejects(
      () => readJsonResponse(new Response("nope", { status: 500 })),
      /Unexpected server response/,
    );
    const okHtml = await readJsonResponse(new Response("<html></html>", { status: 200 }));
    assert.deepEqual(okHtml, {});
  });
});
