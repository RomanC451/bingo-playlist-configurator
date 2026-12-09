import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { playbackStartMs, resolvePlaybackResume } from "./playback-resume.ts";

const clips = [
  { id: "a", startMs: 0, endMs: 30_000 },
  { id: "b", startMs: 5_000, endMs: 9_000 },
];

describe("resolvePlaybackResume", () => {
  it("returns nothing when no song was saved", () => {
    assert.equal(resolvePlaybackResume(clips, null), null);
    assert.equal(resolvePlaybackResume(clips, { clipId: null, progressMs: 1000 }), null);
  });

  it("returns nothing when the saved song was removed", () => {
    assert.equal(
      resolvePlaybackResume(clips, { clipId: "missing", progressMs: 6_000 }),
      null,
    );
  });

  it("restores a position inside the clip", () => {
    assert.deepEqual(resolvePlaybackResume(clips, { clipId: "b", progressMs: 7_000 }), {
      clipId: "b",
      progressMs: 7_000,
    });
  });

  it("keeps the song and starts over when the position is outside the clip", () => {
    assert.deepEqual(resolvePlaybackResume(clips, { clipId: "b", progressMs: 1_000 }), {
      clipId: "b",
      progressMs: 5_000,
    });
    assert.deepEqual(resolvePlaybackResume(clips, { clipId: "b", progressMs: 8_900 }), {
      clipId: "b",
      progressMs: 5_000,
    });
    assert.deepEqual(resolvePlaybackResume(clips, { clipId: "b", progressMs: null }), {
      clipId: "b",
      progressMs: 5_000,
    });
  });
});

describe("playbackStartMs", () => {
  it("uses a saved position inside the clip", () => {
    assert.equal(playbackStartMs(5_000, 9_000, 7_000), 7_000);
  });

  it("starts at the clip start when the save is missing or outside the clip", () => {
    assert.equal(playbackStartMs(5_000, 9_000, null), 5_000);
    assert.equal(playbackStartMs(5_000, 9_000, 5_000), 5_000);
    assert.equal(playbackStartMs(5_000, 9_000, 9_000), 5_000);
  });
});
