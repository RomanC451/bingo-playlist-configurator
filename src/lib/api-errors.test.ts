import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  errorMessageFromBody,
  formatApiErrorMessage,
  formatRetryAfterSeconds,
  isApiErrorPayload,
} from "./api-errors.ts";

describe("api error messages", () => {
  it("formats retry waits and payload messages", () => {
    assert.equal(formatRetryAfterSeconds(0), null);
    assert.equal(formatRetryAfterSeconds(12), "12 seconds");
    assert.equal(formatRetryAfterSeconds(120), "2 minutes");
    assert.equal(formatRetryAfterSeconds(3660), "1h 1m");
    assert.equal(
      formatApiErrorMessage({ error: "playlist missing", source: "spotify" }),
      "Spotify: playlist missing",
    );
    assert.equal(isApiErrorPayload({ error: "nope", source: "internal" }), true);
    assert.equal(errorMessageFromBody({ error: "plain" }, "fallback"), "plain");
    assert.equal(errorMessageFromBody({}, "fallback"), "fallback");
  });
});
