import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isDevLoginPrefillEnabled } from "./dev-login-prefill.ts";

describe("dev login prefill gate", () => {
  it("enables prefill only for local development", () => {
    assert.equal(isDevLoginPrefillEnabled("development", undefined), true);
    assert.equal(isDevLoginPrefillEnabled("production", undefined), false);
    assert.equal(isDevLoginPrefillEnabled("test", undefined), false);
    assert.equal(isDevLoginPrefillEnabled("development", "1"), false);
    assert.equal(isDevLoginPrefillEnabled(undefined, undefined), false);
  });
});
