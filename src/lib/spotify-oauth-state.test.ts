import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createSpotifyOAuthState, verifySpotifyOAuthState } from "./spotify-oauth-state.ts";

describe("spotify oauth state", () => {
  it("accepts a freshly signed state and rejects a tampered one", () => {
    process.env.AUTH_SECRET ||= "test-auth-secret";
    const state = createSpotifyOAuthState("team-1", "user-1", "https://example.com/callback");
    assert.deepEqual(verifySpotifyOAuthState(state), {
      teamId: "team-1",
      userId: "user-1",
      redirectUri: "https://example.com/callback",
    });
    assert.equal(verifySpotifyOAuthState(state + "x"), null);
    assert.equal(verifySpotifyOAuthState("not-a-state"), null);
  });
});
