import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildMemberReviewSummaries,
  buildReviewQueue,
  buildReviewTrackList,
  buildSessionsUserReviewProgressMap,
  computeReviewProgress,
  computeUserReviewProgressForClips,
  getReviewActionLabel,
  groupTeamReviewsByClipId,
  isClipReviewBlockedByOther,
  isOngoingUserReview,
  isReviewCurrent,
  isTrackUnreviewed,
  mapReviewsForTrack,
  pickOngoingSessionReviews,
  resolveTrackPlaybackRange,
  type TrackClipReviewRecord,
  type TrackClipWithProposal,
} from "./track-review.ts";

function clip(overrides: Partial<TrackClipWithProposal> = {}): TrackClipWithProposal {
  return {
    id: "clip-1",
    spotifyTrackId: "track-1",
    trackName: "Song",
    artistName: "Artist",
    albumArtUrl: null,
    durationMs: 180_000,
    position: 0,
    startMs: 0,
    endMs: 30_000,
    uploadedAudioKey: "sessions/a.mp3",
    proposal: null,
    ...overrides,
  };
}

function review(
  overrides: Partial<TrackClipReviewRecord> = {},
): TrackClipReviewRecord {
  return {
    trackClipId: "clip-1",
    userId: "user-1",
    versionId: null,
    verdict: "OK",
    comment: null,
    ...overrides,
  };
}

describe("track review state", () => {
  it("treats a review as stale when the playback version changes", () => {
    const saved = clip({
      proposal: {
        versions: [
          {
            id: "version-2",
            startMs: 4_000,
            endMs: 8_000,
            createdAt: new Date("2026-02-01T00:00:00.000Z"),
            createdBy: { name: "Ada" },
          },
        ],
      },
    });
    const range = resolveTrackPlaybackRange(saved);
    assert.equal(range.versionId, "version-2");
    assert.equal(isReviewCurrent(review({ versionId: null }), range), false);
    assert.equal(isReviewCurrent(review({ versionId: "version-2" }), range), true);
    assert.equal(isTrackUnreviewed(saved, review({ versionId: null })), true);
    assert.equal(isTrackUnreviewed(clip(), review({ versionId: null })), false);
  });

  it("keeps a clip out of the queue when another user holds the lock", () => {
    const locks = new Map([
      ["clip-1", { userId: "user-2", name: "Bea", image: null }],
    ]);
    assert.equal(isClipReviewBlockedByOther("clip-1", locks, "user-1"), true);
    assert.equal(isClipReviewBlockedByOther("clip-1", locks, "user-2"), false);
    assert.equal(isClipReviewBlockedByOther("clip-1", locks, null), true);

    const queue = buildReviewQueue([clip()], new Map(), {
      currentUserId: "user-1",
      locksByClipId: locks,
    });
    assert.equal(queue.length, 0);
  });

  it("builds progress, labels, and ongoing session reviews", () => {
    assert.deepEqual(computeReviewProgress(4, 1), { reviewed: 3, remaining: 1, total: 4 });
    assert.equal(getReviewActionLabel(0), "Start review");
    assert.equal(getReviewActionLabel(2), "Continue review");
    assert.equal(isOngoingUserReview({ reviewed: 1, remaining: 2, total: 3 }), true);
    assert.equal(isOngoingUserReview({ reviewed: 0, remaining: 3, total: 3 }), false);

    const ongoing = pickOngoingSessionReviews(
      [
        {
          id: "session-a",
          name: "A",
          spotifyPlaylistName: null,
          playlistImageUrl: null,
          trackCount: 4,
        },
        {
          id: "session-b",
          name: "B",
          spotifyPlaylistName: "Playlist",
          playlistImageUrl: null,
          trackCount: 2,
        },
      ],
      new Map([
        ["session-a", { reviewed: 1, remaining: 3, total: 4 }],
        ["session-b", { reviewed: 1, remaining: 1, total: 2 }],
      ]),
    );
    assert.deepEqual(
      ongoing.map((entry) => entry.sessionId),
      ["session-b", "session-a"],
    );
  });

  it("summarizes current reviews for a track and for each member", () => {
    const tracks = [
      clip(),
      clip({ id: "clip-2", trackName: "Other", position: 1 }),
    ];
    const reviews = [
      {
        ...review({ trackClipId: "clip-1", verdict: "NOT_OK", comment: "late" }),
        updatedAt: new Date("2026-03-01T00:00:00.000Z"),
        user: { id: "user-1", name: "Ada", email: "ada@example.com" },
      },
      {
        ...review({ trackClipId: "clip-2", userId: "user-2", versionId: "old" }),
        updatedAt: new Date("2026-03-02T00:00:00.000Z"),
        user: { id: "user-2", name: null, email: "bea@example.com" },
      },
    ];

    const mapped = mapReviewsForTrack(tracks[0]!, reviews.filter((item) => item.trackClipId === "clip-1"));
    assert.equal(mapped[0]?.isCurrent, true);
    assert.equal(mapped[0]?.userName, "Ada");

    const grouped = groupTeamReviewsByClipId(reviews);
    const list = buildReviewTrackList(
      tracks,
      new Map([["clip-1", reviews[0]!]]),
      grouped,
    );
    assert.equal(list[0]?.reviewStatus, "not_ok");
    assert.equal(list[1]?.reviewStatus, "pending");

    const progress = computeUserReviewProgressForClips(tracks, [reviews[0]!]);
    assert.deepEqual(progress, { reviewed: 1, remaining: 1, total: 2 });

    const bySession = buildSessionsUserReviewProgressMap(
      tracks.map((track) => ({ ...track, sessionId: "session-1" })),
      [reviews[0]!],
    );
    assert.deepEqual(bySession.get("session-1"), { reviewed: 1, remaining: 1, total: 2 });

    const members = buildMemberReviewSummaries(
      tracks,
      [
        {
          userId: "user-1",
          user: { id: "user-1", name: "Ada", email: "ada@example.com", image: null },
        },
      ],
      reviews,
    );
    assert.equal(members[0]?.reviewed, 1);
    assert.equal(members[0]?.notOkCount, 1);
    assert.equal(members[0]?.reviews[0]?.trackId, "clip-1");
  });
});
