import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildGuestReviewQueue,
  buildGuestReviewTracks,
  computeGuestReviewProgress,
  generateReviewShareToken,
  mapGuestReviewClip,
  mapGuestReviewTrackItem,
} from "./guest-review.ts";
import type { TrackClipWithProposal } from "./track-review.ts";

function clip(id: string, versionId?: string): TrackClipWithProposal {
  return {
    id,
    spotifyTrackId: id,
    trackName: id,
    artistName: "Artist",
    albumArtUrl: null,
    durationMs: 120_000,
    position: 0,
    startMs: 0,
    endMs: 30_000,
    uploadedAudioKey: "sessions/a.mp3",
    proposal: versionId
      ? {
          versions: [
            {
              id: versionId,
              startMs: 1_000,
              endMs: 4_000,
              createdAt: new Date("2026-01-01T00:00:00.000Z"),
            },
          ],
        }
      : null,
  };
}

describe("guest review helpers", () => {
  it("creates a url-safe share token", () => {
    const token = generateReviewShareToken();
    assert.match(token, /^[A-Za-z0-9_-]+$/);
    assert.notEqual(token, generateReviewShareToken());
  });

  it("maps the current clip range and hides a stale guest review", () => {
    const current = mapGuestReviewClip(clip("clip-1", "version-1"));
    assert.equal(current.startMs, 1_000);
    assert.equal(current.playbackSource, "saved");
    assert.equal(current.hasUploadedAudio, true);

    const stale = mapGuestReviewTrackItem(clip("clip-1", "version-1"), {
      versionId: null,
      verdict: "OK",
      comment: null,
    });
    assert.equal(stale.review, null);

    const fresh = mapGuestReviewTrackItem(clip("clip-1", "version-1"), {
      versionId: "version-1",
      verdict: "NOT_OK",
      comment: "cut early",
    });
    assert.deepEqual(fresh.review, { verdict: "NOT_OK", comment: "cut early" });
  });

  it("queues only clips whose current version has not been reviewed", () => {
    const clips = [clip("clip-1"), clip("clip-2", "version-2")];
    const reviews = new Map([
      ["clip-1", { versionId: null, verdict: "OK" as const, comment: null }],
    ]);
    const tracks = buildGuestReviewTracks(clips, reviews);
    assert.equal(tracks[0]?.review?.verdict, "OK");
    assert.equal(tracks[1]?.review, null);

    const queue = buildGuestReviewQueue(clips, reviews);
    assert.deepEqual(
      queue.map((item) => item.id),
      ["clip-2"],
    );
    assert.deepEqual(computeGuestReviewProgress(2, queue.length), {
      reviewed: 1,
      remaining: 1,
      total: 2,
    });
  });
});
