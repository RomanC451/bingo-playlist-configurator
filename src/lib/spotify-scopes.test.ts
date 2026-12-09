import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildSpotifyAuthUrl, SPOTIFY_SCOPES } from "./spotify-types.ts";

const PLAYLIST_IMPORT_SCOPES = [
  "playlist-read-private",
  "playlist-read-collaborative",
  "user-read-email",
  "user-read-private",
];

const PLAYBACK_SCOPES = [
  "streaming",
  "user-modify-playback-state",
  "user-read-playback-state",
  "user-read-currently-playing",
];

describe("Spotify connection", () => {
  it("asks Spotify only for playlist import and profile access", () => {
    process.env.SPOTIFY_CLIENT_ID = "test-client";
    const url = new URL(
      buildSpotifyAuthUrl("state-1", "http://127.0.0.1:3000/api/spotify/callback"),
    );

    const scopes = url.searchParams.get("scope")?.split(" ") ?? [];
    assert.deepEqual(scopes, SPOTIFY_SCOPES.split(" "));
    assert.deepEqual(new Set(scopes), new Set(PLAYLIST_IMPORT_SCOPES));
    for (const scope of PLAYBACK_SCOPES) {
      assert.equal(scopes.includes(scope), false, scope);
    }
  });
});
