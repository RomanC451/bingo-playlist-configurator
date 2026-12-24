import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import {
  apiErrorJson,
  errorMessageFromBody,
  externalErrorFromBody,
  formatApiErrorMessage,
  formatRetryAfterSeconds,
  internalError,
  rateLimitWaitTime,
  spotifyErrorResponse,
} from "./api-errors.ts";
import { inferGridSizeFromLayout } from "./cheat-sheet/grid.ts";
import { giveawayAvatarSrc, isAllowedGiveawayImageUrl } from "./giveaway/avatar.ts";
import {
  applyPlaybackRateLimit,
  isPlaybackRateLimited,
  reportPlaybackError,
} from "./playback-client.ts";
import { formatRelativeTime } from "./relative-time.ts";
import { SpotifyApiError } from "./spotify.ts";
import { getTutorial, isContextualTutorial, listTutorials } from "./tutorials/index.ts";
import {
  pathnameMatchesTutorialHref,
  resolveTutorialTarget,
} from "./tutorials/resolve-tutorial-target.ts";
import { peaksFromDecodedAudio, parseStoredWaveformPeaks } from "./waveform-peaks.ts";

describe("remaining api error branches", () => {
  it("formats waits, spotify payloads, and response helpers", async () => {
    assert.equal(formatRetryAfterSeconds(90), "1 minute");
    assert.equal(formatRetryAfterSeconds(3600), "1 hour");
    assert.equal(formatRetryAfterSeconds(7200), "2 hours");
    assert.equal(
      rateLimitWaitTime({
        error: "slow down",
        source: "spotify",
        retryAfterSeconds: 12,
      }),
      "12 seconds",
    );
    assert.equal(rateLimitWaitTime({ error: "nope", source: "internal" }), "Try again later");
    assert.equal(formatApiErrorMessage({ error: "Spotify is busy", source: "spotify" }), "Spotify is busy");
    assert.equal(formatApiErrorMessage({}, "fallback"), "fallback");
    assert.equal(errorMessageFromBody({ error: "plain" }, "fallback"), "plain");
    assert.equal(externalErrorFromBody({ error: "x", source: "internal" }), null);
    assert.equal(externalErrorFromBody({ error: "x", source: "spotify" })?.error, "x");

    const internal = internalError("Nope", 404);
    assert.equal(internal.status, 404);
    assert.deepEqual(await internal.json(), { error: "Nope", source: "internal" });
    assert.equal(apiErrorJson({ error: "bad", source: "internal" }, 400).status, 400);

    const denied = await spotifyErrorResponse(
      new SpotifyApiError("playlist_access_denied", 403, "forbidden"),
    ).json();
    assert.match(String(denied.error), /cannot read this playlist/);

    const limited = await spotifyErrorResponse(
      new SpotifyApiError("rate", 429, "slow", 30),
    ).json();
    assert.match(String(limited.error), /rate limit/);
    assert.equal(limited.retryAfterSeconds, 30);
  });
});

describe("relative time and waveforms", () => {
  it("covers older relative labels and stored peaks", () => {
    assert.match(formatRelativeTime(new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString()), /hour/);
    assert.match(formatRelativeTime(new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString()), /day/);
    assert.match(
      formatRelativeTime(new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString()),
      /[A-Za-z]/,
    );

    const stereo = {
      length: 4,
      numberOfChannels: 2,
      getChannelData(channel: number) {
        return channel === 0
          ? new Float32Array([0.2, 0.4, 0.1, 0])
          : new Float32Array([0.8, 0, 0.2, 0.1]);
      },
    };
    assert.equal(peaksFromDecodedAudio(stereo, 2).length, 2);
    assert.deepEqual(parseStoredWaveformPeaks([0.1, 0.2]), [0.1, 0.2]);
    assert.equal(parseStoredWaveformPeaks([]), null);
    assert.equal(parseStoredWaveformPeaks(["x"]), null);
  });
});

describe("giveaway avatars and tutorials", () => {
  it("builds proxied avatar urls and lists tours", async () => {
    assert.equal(isAllowedGiveawayImageUrl("not-a-url"), false);
    assert.equal(isAllowedGiveawayImageUrl("https://user:pass@cdninstagram.com/a.jpg"), false);
    assert.equal(isAllowedGiveawayImageUrl("https://localhost/a.jpg"), false);
    assert.equal(isAllowedGiveawayImageUrl("https://fbcdn.net/a.jpg"), true);
    assert.equal(giveawayAvatarSrc(null), null);
    assert.match(
      giveawayAvatarSrc("https://scontent.cdninstagram.com/photo.jpg") ?? "",
      /\/api\/tools\/giveaway\/avatar\?url=/,
    );

    assert.equal(getTutorial("dashboard").route, "/dashboard");
    assert.ok(listTutorials().length > 5);
    assert.equal(isContextualTutorial("edit-locks"), true);
    assert.equal(isContextualTutorial("dashboard"), false);
    assert.equal(pathnameMatchesTutorialHref("/dashboard?x=1", "/dashboard"), true);

    const dashboard = await resolveTutorialTarget("dashboard");
    assert.deepEqual(dashboard, { ok: true, href: "/dashboard" });
  });

  it("resolves team and session tours from mocked APIs", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === "/api/teams") {
        return new Response(JSON.stringify({ teams: [{ id: "team-1", name: "Team" }], activeTeamId: "team-1" }));
      }
      if (url.startsWith("/api/sessions?")) {
        return new Response(JSON.stringify([{ id: "session-1", userReviewProgress: { total: 2 } }]));
      }
      if (url === "/api/sessions/session-1") {
        return new Response(JSON.stringify({ tracks: [{ id: "clip-2", position: 1 }, { id: "clip-1", position: 0 }] }));
      }
      if (url.endsWith("/guess-share")) {
        return new Response(JSON.stringify({ guessShareEnabled: true, guessShareToken: "guess-token" }));
      }
      return new Response("missing", { status: 404 });
    }) as typeof fetch;

    try {
      assert.deepEqual(await resolveTutorialTarget("team-settings"), {
        ok: true,
        href: "/teams/team-1/settings",
        teamId: "team-1",
      });
      const editor = await resolveTutorialTarget("track-editor");
      assert.equal(editor.ok, true);
      if (editor.ok) assert.match(editor.href, /clip-1/);
      const guest = await resolveTutorialTarget("clip-guess-guest");
      assert.equal(guest.ok, true);
      if (guest.ok) assert.equal(guest.href, "/guess/guess-token");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

describe("playback rate limits and grid layout", () => {
  it("records a rate limit and infers a 3x3 layout", () => {
    applyPlaybackRateLimit(1);
    assert.equal(isPlaybackRateLimited(), true);
    const message = reportPlaybackError(
      new Response(null, { status: 500 }),
      { error: "failed" },
      "fallback",
      { toast: false },
    );
    assert.equal(message, "failed");

    assert.equal(
      inferGridSizeFromLayout("Card #1\nA\nB\nC\n\n\nD\nE\nF\n\n\nG\nH\nI"),
      3,
    );
    assert.equal(inferGridSizeFromLayout("no card"), null);
  });
});

describe("playback volume", () => {
  before(() => {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => {
          store.set(key, String(value));
        },
      },
    });
    Object.defineProperty(globalThis, "window", { configurable: true, value: globalThis });
  });

  it("clamps and remembers the shared volume", async () => {
    const volume = await import("./playback-volume.ts");
    assert.equal(volume.setSharedPlaybackVolume(2), 1);
    assert.equal(volume.setSharedPlaybackVolume(-1), 0);
    const element = { volume: 1 } as HTMLAudioElement;
    volume.registerHtmlAudioElement(element);
    assert.equal(volume.setSharedPlaybackVolume(0.4), 0.4);
    assert.equal(element.volume, 0.4);
    assert.equal(volume.getSharedPlaybackVolume(), 0.4);
  });
});
