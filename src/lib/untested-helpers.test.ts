import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { serializeAction } from "./ambassadors/queries.ts";
import { normalizeProofUrl, proofImageFromFile } from "./ambassadors/proof.ts";
import { isSocialActionType } from "./ambassadors/scoring.ts";
import { generateGuessShareToken, GuessShareError } from "./clip-guess.ts";
import { generateReviewShareToken, ReviewShareError } from "./guest-review.ts";
import { LOADING_THRESHOLD_MS } from "./loading-threshold.ts";
import { generatePlaybackShareToken, PlaybackShareError } from "./public-playback.ts";
import { S3AudioConfigError } from "./s3-audio.ts";
import {
  canStartSpotifyOAuthFromOrigin,
  getSpotifyLinkFallbackUrl,
  getSpotifyLoopbackLinkUrl,
  getSpotifyRedirectUri,
  getSpotifyTeamSettingsUrl,
  isLoopbackRedirectUri,
  isProductionHttpsOrigin,
  isSpotifyConfigured,
  originFromHeaders,
  requestOrigin,
  requireSpotifyConfig,
  resolveSpotifyRedirectUri,
  resolveSpotifyRedirectUriFromOrigin,
} from "./spotify-config.ts";
import { extractPlaylistId, isPlayableAudioTrack } from "./spotify-types.ts";
import { formatTeamRoleLabel, isTeamManagerRole } from "./team-client.ts";
import { mapAttentionFlaggedBy } from "./track-attention.ts";

const spotifyEnv = {
  SPOTIFY_CLIENT_ID: process.env.SPOTIFY_CLIENT_ID,
  SPOTIFY_CLIENT_SECRET: process.env.SPOTIFY_CLIENT_SECRET,
  SPOTIFY_REDIRECT_URI: process.env.SPOTIFY_REDIRECT_URI,
};

afterEach(() => {
  for (const [key, value] of Object.entries(spotifyEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("ambassador proof helpers", () => {
  it("accepts a small screenshot and rejects other files", () => {
    const png = new File([new Uint8Array([1, 2, 3])], "proof.png", { type: "image/png" });
    assert.equal(proofImageFromFile(png).error, null);

    const text = new File(["nope"], "proof.txt", { type: "text/plain" });
    assert.match(proofImageFromFile(text).error ?? "", /JPG, PNG, WEBP, or GIF/);

    const empty = new File([], "empty.png", { type: "image/png" });
    assert.match(proofImageFromFile(empty).error ?? "", /under 4 MB/);

    const unnamed = new File([new Uint8Array([1, 2, 3])], "shot.PNG", { type: "" });
    assert.equal(proofImageFromFile(unnamed).mimeType, "image/png");
  });

  it("keeps http links and rejects other proof urls", () => {
    assert.deepEqual(normalizeProofUrl("  "), { url: null, error: null });
    assert.equal(normalizeProofUrl("https://example.com/post").url, "https://example.com/post");
    assert.match(normalizeProofUrl("ftp://example.com/post").error ?? "", /http/);
    assert.match(normalizeProofUrl("not a link").error ?? "", /valid link/);
  });
});

describe("ambassador action serialization", () => {
  it("labels a stored action and marks whether a screenshot exists", () => {
    const serialized = serializeAction({
      id: "act_1",
      type: "SHARE_POST",
      status: "PENDING",
      points: 0,
      proofUrl: "https://example.com/post",
      proofMimeType: "image/png",
      participantName: null,
      note: "Shared the post",
      reviewNote: null,
      createdAt: new Date("2026-12-24T12:00:00.000Z"),
      edition: { id: "ed_1", number: 1, name: "Ediția 1" },
    });

    assert.equal(serialized.label, "Share of an official post");
    assert.equal(serialized.hasProof, true);
    assert.equal(serialized.createdAt, "2026-12-24T12:00:00.000Z");
    assert.equal(isSocialActionType("SHARE_POST"), true);
    assert.equal(isSocialActionType("PARTICIPANT"), false);
  });
});

describe("share tokens and errors", () => {
  it("creates url-safe share tokens and typed share errors", () => {
    assert.match(generateGuessShareToken(), /^[A-Za-z0-9_-]+$/);
    assert.match(generateReviewShareToken(), /^[A-Za-z0-9_-]+$/);
    assert.match(generatePlaybackShareToken(), /^[A-Za-z0-9_-]+$/);

    const guess = new GuessShareError("Guess link not found or disabled");
    assert.equal(guess.status, 404);
    const review = new ReviewShareError("Session has no team for playback", 403);
    assert.equal(review.status, 403);
    const playback = new PlaybackShareError("Playback link not found or disabled");
    assert.equal(playback.name, "PlaybackShareError");
    assert.equal(LOADING_THRESHOLD_MS, 200);
  });
});

describe("spotify config and track helpers", () => {
  it("builds local and production Spotify urls", () => {
    delete process.env.SPOTIFY_REDIRECT_URI;
    delete process.env.SPOTIFY_CLIENT_ID;
    delete process.env.SPOTIFY_CLIENT_SECRET;

    assert.equal(getSpotifyRedirectUri(), "http://127.0.0.1:3000/api/spotify/callback");
    assert.equal(getSpotifyTeamSettingsUrl("team_1"), "http://127.0.0.1:3000/teams/team_1/settings");
    assert.equal(getSpotifyLinkFallbackUrl("team_1"), "http://127.0.0.1:3000/teams/team_1/settings");
    assert.equal(getSpotifyLinkFallbackUrl(), "http://127.0.0.1:3000/teams");
    assert.equal(
      getSpotifyLoopbackLinkUrl("team_1"),
      "http://127.0.0.1:3000/teams/team_1/settings/connect-spotify",
    );
    assert.equal(isLoopbackRedirectUri("http://localhost:3000/api/spotify/callback"), true);
    assert.equal(isLoopbackRedirectUri("not a url"), false);
    assert.equal(isProductionHttpsOrigin("https://bingo.example"), true);
    assert.equal(isProductionHttpsOrigin("https://192.168.1.4"), false);
    assert.equal(isProductionHttpsOrigin("http://bingo.example"), false);
    assert.equal(isSpotifyConfigured(), false);
    assert.throws(() => requireSpotifyConfig(), /SPOTIFY_NOT_CONFIGURED/);

    process.env.SPOTIFY_CLIENT_ID = "client";
    process.env.SPOTIFY_CLIENT_SECRET = "secret";
    process.env.SPOTIFY_REDIRECT_URI = "https://bingo.example/api/spotify/callback";
    assert.equal(isSpotifyConfigured(), true);
    assert.deepEqual(requireSpotifyConfig(), {
      clientId: "client",
      clientSecret: "secret",
      redirectUri: "https://bingo.example/api/spotify/callback",
    });
    assert.equal(
      resolveSpotifyRedirectUriFromOrigin("https://bingo.example"),
      "https://bingo.example/api/spotify/callback",
    );
    assert.equal(
      resolveSpotifyRedirectUri(
        new Request("https://bingo.example/api/spotify/link", {
          headers: { "x-forwarded-host": "bingo.example", "x-forwarded-proto": "https" },
        }),
      ),
      "https://bingo.example/api/spotify/callback",
    );
    assert.equal(canStartSpotifyOAuthFromOrigin("http://127.0.0.1:3000", "http://127.0.0.1:3000/api/spotify/callback"), true);
    assert.equal(
      canStartSpotifyOAuthFromOrigin("https://bingo.example", "https://bingo.example/api/spotify/callback"),
      true,
    );
    assert.equal(canStartSpotifyOAuthFromOrigin("https://other.example", "https://bingo.example/api/spotify/callback"), false);
  });

  it("reads the request origin and playlist ids", () => {
    assert.equal(
      requestOrigin(
        new Request("http://127.0.0.1:3000/api/spotify/link", {
          headers: { "x-forwarded-host": "bingo.example, proxy", "x-forwarded-proto": "https" },
        }),
      ),
      "https://bingo.example",
    );
    assert.equal(originFromHeaders(new Headers({ host: "127.0.0.1:3000" })), "http://127.0.0.1:3000");
    assert.equal(extractPlaylistId("spotify:playlist:abcdefghijklmnopqrstuv"), "abcdefghijklmnopqrstuv");
    assert.equal(extractPlaylistId("https://open.spotify.com/playlist/abcdefghijklmnopqrstuv"), "abcdefghijklmnopqrstuv");
    assert.equal(extractPlaylistId("short"), null);
    assert.equal(
      isPlayableAudioTrack({
        id: "track",
        name: "Song",
        duration_ms: 120000,
        artists: [{ name: "Artist" }],
        album: { images: [] },
      }),
      true,
    );
    assert.equal(
      isPlayableAudioTrack({
        id: "local",
        name: "Local",
        duration_ms: 120000,
        is_local: true,
        artists: [],
        album: { images: [] },
      }),
      false,
    );
  });
});

describe("team and attention helpers", () => {
  it("labels team roles and flagged users", () => {
    assert.equal(isTeamManagerRole("OWNER"), true);
    assert.equal(isTeamManagerRole("MEMBER"), false);
    assert.equal(formatTeamRoleLabel("ADMIN"), "Admin");
    assert.equal(formatTeamRoleLabel("MEMBER"), "Member");
    assert.deepEqual(
      mapAttentionFlaggedBy({
        id: "user_1",
        name: null,
        email: "ana@example.com",
        image: null,
      }),
      { userId: "user_1", name: "ana", image: null },
    );
    assert.equal(mapAttentionFlaggedBy(null), null);
  });
});

describe("uploaded audio storage config", () => {
  it("refuses S3 access when the bucket credentials are missing", async () => {
    const previous = {
      S3_AUDIO_BUCKET: process.env.S3_AUDIO_BUCKET,
      AWS_REGION: process.env.AWS_REGION,
      AWS_ACCESS_KEY_ID: process.env.AWS_ACCESS_KEY_ID,
      AWS_SECRET_ACCESS_KEY: process.env.AWS_SECRET_ACCESS_KEY,
    };
    delete process.env.S3_AUDIO_BUCKET;
    delete process.env.AWS_REGION;
    delete process.env.AWS_ACCESS_KEY_ID;
    delete process.env.AWS_SECRET_ACCESS_KEY;

    try {
      const { getAudioObjectBuffer } = await import("./s3-audio.ts");
      await assert.rejects(() => getAudioObjectBuffer("sessions/a/tracks/b.mp3"), S3AudioConfigError);
    } finally {
      for (const [key, value] of Object.entries(previous)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });
});
