import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildUploadedAudioKey,
  extensionForMimeType,
  hasUploadedAudio,
  isAllowedUploadedAudioMimeType,
  mapUploadedAudioMetadata,
  playbackItemId,
  publicGuessAudioStreamPath,
  publicPlaybackAudioStreamPath,
  publicReviewAudioStreamPath,
  sessionTrackAudioStreamPath,
} from "./uploaded-audio.ts";

describe("uploaded audio helpers", () => {
  it("builds session keys and stream paths", () => {
    assert.equal(
      buildUploadedAudioKey("session-1", "clip-1", ".MP3"),
      "sessions/session-1/tracks/clip-1.mp3",
    );
    assert.equal(
      sessionTrackAudioStreamPath("session-1", "clip-1"),
      "/api/sessions/session-1/tracks/clip-1/audio/stream",
    );
    assert.equal(
      publicGuessAudioStreamPath("share token", "clip/1", "guest-1"),
      "/api/public/guess/share%20token/audio/clip%2F1?guest=guest-1",
    );
    assert.equal(
      publicReviewAudioStreamPath("token", "clip-1"),
      "/api/public/review/token/audio/clip-1",
    );
    assert.equal(
      publicPlaybackAudioStreamPath("token", "clip-1"),
      "/api/public/playback/token/audio/clip-1",
    );
    assert.equal(playbackItemId({ id: "clip-1" }), "clip-1");
  });

  it("accepts supported mime types and maps complete metadata", () => {
    assert.equal(isAllowedUploadedAudioMimeType("audio/mpeg"), true);
    assert.equal(isAllowedUploadedAudioMimeType("audio/ogg"), false);
    assert.equal(extensionForMimeType("audio/mpeg"), "mp3");
    assert.equal(extensionForMimeType("audio/mp4"), "m4a");
    assert.equal(extensionForMimeType("audio/wav"), "wav");
    assert.equal(extensionForMimeType("audio/ogg"), "bin");
    assert.equal(hasUploadedAudio({ uploadedAudioKey: "sessions/a.mp3" }), true);
    assert.equal(hasUploadedAudio({ uploadedAudioKey: null }), false);

    const uploadedAt = new Date("2026-12-09T10:00:00.000Z");
    assert.deepEqual(
      mapUploadedAudioMetadata({
        uploadedAudioKey: "sessions/a.mp3",
        uploadedAudioMimeType: "audio/mpeg",
        uploadedAudioSizeBytes: 1200,
        uploadedAudioDurationMs: 180000,
        uploadedAudioUploadedAt: uploadedAt,
      }),
      {
        key: "sessions/a.mp3",
        mimeType: "audio/mpeg",
        sizeBytes: 1200,
        durationMs: 180000,
        uploadedAt: uploadedAt.toISOString(),
      },
    );
    assert.equal(
      mapUploadedAudioMetadata({
        uploadedAudioKey: "sessions/a.mp3",
        uploadedAudioMimeType: null,
        uploadedAudioSizeBytes: 1200,
        uploadedAudioDurationMs: 180000,
        uploadedAudioUploadedAt: uploadedAt,
      }),
      null,
    );
  });
});
