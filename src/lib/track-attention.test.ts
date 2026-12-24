import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { mapAttentionFlaggedBy } from "./track-attention.ts";

describe("attention flags", () => {
  it("uses the display name or the email local part", () => {
    assert.equal(mapAttentionFlaggedBy(null), null);
    assert.deepEqual(
      mapAttentionFlaggedBy({
        id: "user-1",
        name: null,
        email: "ada@example.com",
        image: null,
      }),
      { userId: "user-1", name: "ada", image: null },
    );
  });
});
