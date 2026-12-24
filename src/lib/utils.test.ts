import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cn } from "./utils.ts";

describe("cn", () => {
  it("joins truthy class names", () => {
    assert.equal(cn("a", false, null, undefined, "b"), "a b");
  });
});
