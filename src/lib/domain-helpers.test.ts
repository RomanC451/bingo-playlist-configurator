import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { extractFromPages } from "./cheat-sheet/pdf.ts";
import {
  formatPlaylistTrackLabel,
  matchScore,
  playlistTrackLabels,
  sequenceMatcherRatio,
} from "./cheat-sheet/match.ts";
import { comparisonText, titleComparisonKey } from "./cheat-sheet/normalize.ts";
import { isOddGrid } from "./cheat-sheet/generate-pdf.ts";
import {
  buildGuessChoices,
  buildGuessClipQueue,
  computeGuessProgress,
  generateGuessShareToken,
  isCorrectGuess,
} from "./clip-guess.ts";
import { generateReviewShareToken } from "./guest-review.ts";
import { isFullWidthPage, isSplitNavPage } from "./page-layout.ts";
import { generatePlaybackShareToken, mapPublicPlaybackSession } from "./public-playback.ts";
import { formatTeamRoleLabel, isTeamManagerRole } from "./team-client.ts";
import { attachPlaybackRanges } from "./track-summaries.ts";

describe("layout and team labels", () => {
  it("recognizes full-width and split-nav routes", () => {
    assert.equal(isFullWidthPage("/sessions/s1/tracks/c1"), true);
    assert.equal(isFullWidthPage("/sessions/s1/edit"), false);
    assert.equal(isSplitNavPage("/sessions/s1/review"), true);
    assert.equal(isSplitNavPage("/sessions/s1/play"), false);
  });

  it("labels team roles", () => {
    assert.equal(isTeamManagerRole("OWNER"), true);
    assert.equal(isTeamManagerRole("MEMBER"), false);
    assert.equal(formatTeamRoleLabel("ADMIN"), "Admin");
    assert.equal(formatTeamRoleLabel("MEMBER"), "Member");
  });
});

describe("share tokens and playback mapping", () => {
  it("creates url-safe guess and playback tokens", () => {
    assert.match(generateGuessShareToken(), /^[A-Za-z0-9_-]+$/);
    assert.match(generatePlaybackShareToken(), /^[A-Za-z0-9_-]+$/);
    assert.match(generateReviewShareToken(), /^[A-Za-z0-9_-]+$/);
  });

  it("maps public playback clips onto the saved range", () => {
    const mapped = mapPublicPlaybackSession({
      id: "session-1",
      name: "Night",
      teamId: "team-1",
      playbackShareEnabled: true,
      playbackShareToken: "play",
      trackClips: [
        {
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
          uploadedAudioUploadedAt: new Date("2026-12-09T10:00:00.000Z"),
          proposal: {
            versions: [
              {
                id: "version-1",
                startMs: 5_000,
                endMs: 9_000,
                createdAt: new Date("2026-12-09T10:00:00.000Z"),
                createdBy: { name: "Ada", email: "ada@example.com" },
              },
            ],
          },
        },
      ],
    } as Parameters<typeof mapPublicPlaybackSession>[0]);

    assert.equal(mapped.trackClips[0]?.startMs, 5_000);
    assert.equal(mapped.trackClips[0]?.endMs, 9_000);
    assert.equal(mapped.trackClips[0]?.hasUploadedAudio, true);
    assert.equal(mapped.trackClips[0]?.audioRevision, "2026-12-09T10:00:00.000Z");
  });

  it("attaches the latest playback range to each clip", () => {
    const [clip] = attachPlaybackRanges([
      {
        startMs: 0,
        endMs: 30_000,
        proposal: {
          versions: [
            {
              id: "old",
              startMs: 1_000,
              endMs: 2_000,
              createdAt: new Date("2026-01-01T00:00:00.000Z"),
            },
            {
              id: "new",
              startMs: 4_000,
              endMs: 8_000,
              createdAt: new Date("2026-02-01T00:00:00.000Z"),
            },
          ],
        },
      },
    ]);
    assert.equal(clip?.playbackStartMs, 4_000);
    assert.equal(clip?.playbackRange.versionId, "new");
  });
});

describe("clip guess helpers", () => {
  it("builds choices, progress, and a remaining queue", () => {
    const clips = [
      {
        id: "clip-1",
        position: 0,
        spotifyTrackId: "t1",
        trackName: "One",
        artistName: "A",
        playbackStartMs: 0,
        playbackEndMs: 30_000,
        uploadedAudioKey: "a.mp3",
      },
      {
        id: "clip-2",
        position: 1,
        spotifyTrackId: "t2",
        trackName: "Two",
        artistName: "B",
        playbackStartMs: 1_000,
        playbackEndMs: 5_000,
        uploadedAudioKey: null,
      },
    ];

    assert.deepEqual(
      buildGuessChoices(clips).map((choice) => choice.id),
      ["clip-1", "clip-2"],
    );
    assert.deepEqual(computeGuessProgress(2, 1), { total: 2, guessed: 1, remaining: 1 });
    assert.equal(isCorrectGuess("clip-1", "clip-1"), true);
    assert.equal(isCorrectGuess("clip-1", "clip-2"), false);

    const queue = buildGuessClipQueue(clips, new Set(["clip-1"]));
    assert.equal(queue.length, 1);
    assert.equal(queue[0]?.id, "clip-2");
    assert.equal(queue[0]?.hasUploadedAudio, false);
  });
});

describe("cheat-sheet matching helpers", () => {
  it("normalizes titles, labels, and match scores", () => {
    assert.equal(isOddGrid(5), true);
    assert.equal(isOddGrid(4), false);
    assert.equal(comparisonText("  Hello   World "), "hello world");
    assert.equal(titleComparisonKey("Song (feat. Artist) - Other"), "song");
    assert.equal(sequenceMatcherRatio("abc", "abc"), 1);
    assert.equal(formatPlaylistTrackLabel({ name: "Song", artist: "Band" }, true), "Song - Band");
    assert.deepEqual(
      playlistTrackLabels(
        [
          { name: "Song", artist: "Band" },
          { name: "Song", artist: "Band" },
        ],
        false,
      ),
      ["Song"],
    );
    assert.ok(matchScore("Song", "Song - Band") > 0.8);

    const extracted = extractFromPages([
      { text: "SONG LIST", words: [], pageNumber: 2 },
    ]);
    assert.equal(extracted.playlistName, "Playlist");
    assert.deepEqual(extracted.cards, []);
  });
});
