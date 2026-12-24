import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  clipReactionTypeFromValue,
  mapClipReactionType,
  mapVersionReactions,
  reactionCountsFromEntries,
} from "./clip-reactions.ts";

describe("clip reactions", () => {
  it("counts likes and dislikes and maps the current user", () => {
    assert.deepEqual(
      reactionCountsFromEntries([{ reaction: "LIKE" }, { reaction: "DISLIKE" }, { reaction: "LIKE" }]),
      { likeCount: 2, dislikeCount: 1 },
    );
    assert.equal(mapClipReactionType("LIKE"), "like");
    assert.equal(clipReactionTypeFromValue("dislike"), "DISLIKE");

    const mapped = mapVersionReactions(
      [
        {
          reaction: "LIKE",
          userId: "user-1",
          user: { id: "user-1", name: null, email: "ada@example.com", image: null },
        },
        {
          reaction: "DISLIKE",
          userId: "user-2",
          user: { id: "user-2", name: "Bea", email: "bea@example.com", image: "https://example.com/b.png" },
        },
      ],
      "user-1",
    );
    assert.equal(mapped.likeCount, 1);
    assert.equal(mapped.dislikeCount, 1);
    assert.equal(mapped.currentUserReaction, "like");
    assert.equal(mapped.likedBy[0]?.name, "ada");
    assert.equal(mapped.dislikedBy[0]?.name, "Bea");
  });
});
