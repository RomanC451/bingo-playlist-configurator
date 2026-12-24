import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isTrackLockedByOther } from "./track-edit-lock.ts";

describe("isTrackLockedByOther", () => {
  it("treats a missing lock as unlocked and another user's lock as blocked", () => {
    assert.equal(isTrackLockedByOther(null, "user-1"), false);
    assert.equal(
      isTrackLockedByOther({ userId: "user-2", name: "Bea", image: null }, "user-1"),
      true,
    );
    assert.equal(
      isTrackLockedByOther({ userId: "user-1", name: "Ada", image: null }, "user-1"),
      false,
    );
    assert.equal(
      isTrackLockedByOther({ userId: "user-2", name: "Bea", image: null }, null),
      true,
    );
  });
});
