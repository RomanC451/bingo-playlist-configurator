import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { settlePlay, shouldAutoFinishClip, type ClipFinishProbe } from "./clip-auto-advance.ts";

function probe(overrides: Partial<ClipFinishProbe>): ClipFinishProbe {
  return {
    progressMs: 0,
    startMs: 0,
    endMs: 30_000,
    durationMs: 180_000,
    paused: false,
    ended: false,
    userPaused: false,
    overdue: false,
    ...overrides,
  };
}

describe("shouldAutoFinishClip", () => {
  it("finishes once playback reaches the saved end", () => {
    assert.equal(shouldAutoFinishClip(probe({ progressMs: 29_980 })), true);
  });

  it("does not finish a song the listener paused", () => {
    assert.equal(
      shouldAutoFinishClip(probe({ progressMs: 29_000, paused: true, userPaused: true })),
      false,
    );
  });

  it("finishes when Android pauses near the end without an ended event", () => {
    assert.equal(
      shouldAutoFinishClip(probe({ progressMs: 28_200, paused: true, ended: false })),
      true,
    );
  });

  it("keeps playing when the browser pauses well before the cut", () => {
    assert.equal(shouldAutoFinishClip(probe({ progressMs: 10_000, paused: true })), false);
  });

  it("finishes when the file ends before the saved clip end", () => {
    assert.equal(
      shouldAutoFinishClip(
        probe({
          progressMs: 27_800,
          endMs: 30_000,
          durationMs: 28_000,
          paused: true,
          ended: false,
        }),
      ),
      true,
    );
  });

  it("does not treat a frozen clock in the middle of the song as the end", () => {
    assert.equal(shouldAutoFinishClip(probe({ progressMs: 12_000, overdue: true })), false);
  });

  it("finishes when the clock runs out and currentTime stalled near the end", () => {
    assert.equal(
      shouldAutoFinishClip(probe({ progressMs: 28_000, paused: true, overdue: true })),
      true,
    );
  });
});

describe("settlePlay", () => {
  it("resolves when play() settles", async () => {
    await settlePlay(Promise.resolve(), () => true, 200);
  });

  it("resolves a hung play() once audio is already audible", async () => {
    await settlePlay(new Promise<void>(() => {}), () => false, 20);
  });

  it("rejects a hung play() that never starts", async () => {
    await assert.rejects(settlePlay(new Promise<void>(() => {}), () => true, 20), /PLAY_TIMEOUT/);
  });
});
