import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatRelativeTime } from "./relative-time.ts";

describe("formatRelativeTime", () => {
  it("says just now for a recent timestamp", () => {
    assert.equal(formatRelativeTime(new Date().toISOString()), "Just now");
  });

  it("uses a relative minute label for older timestamps", () => {
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    assert.match(formatRelativeTime(fiveMinutesAgo), /minute/);
  });
});
