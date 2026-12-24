import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  guestReviewClipStorageKey,
  guestReviewIdStorageKey,
  guestReviewNameStorageKey,
  guestReviewStartedStorageKey,
} from "./guest-review-shared.ts";
import { guestStorageKey } from "./clip-guess-shared.ts";

describe("guest storage keys", () => {
  it("scopes review and guess keys to the share token", () => {
    assert.equal(guestReviewIdStorageKey("tok"), "guest-review-guest-id:tok");
    assert.equal(guestReviewNameStorageKey("tok"), "guest-review-guest-name:tok");
    assert.equal(guestReviewStartedStorageKey("tok"), "guest-review-started:tok");
    assert.equal(guestReviewClipStorageKey("tok"), "guest-review-clip:tok");
    assert.equal(guestStorageKey("tok"), "clip-guess-guest-id:tok");
  });
});
