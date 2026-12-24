import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getLatestVersion,
  hasCustomClip,
  resolvePlaybackRange,
} from "./clip-selection.ts";

describe("resolvePlaybackRange", () => {
  it("uses the default clip when no version exists", () => {
    assert.deepEqual(resolvePlaybackRange({ startMs: 0, endMs: 30_000 }, null), {
      startMs: 0,
      endMs: 30_000,
      source: "default",
    });
  });

  it("uses the saved version and the editor name", () => {
    const range = resolvePlaybackRange(
      { startMs: 0, endMs: 30_000 },
      {
        id: "version-1",
        startMs: 5_000,
        endMs: 9_000,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        createdBy: { name: "Ada", email: "ada@example.com" },
      },
    );
    assert.deepEqual(range, {
      startMs: 5_000,
      endMs: 9_000,
      versionId: "version-1",
      editorName: "Ada",
      source: "saved",
    });
  });

  it("falls back to the email local part and then a generic editor name", () => {
    const fromEmail = resolvePlaybackRange(
      { startMs: 0, endMs: 1_000 },
      {
        id: "version-2",
        startMs: 100,
        endMs: 400,
        createdAt: new Date("2026-01-02T00:00:00.000Z"),
        createdBy: { name: null, email: "grace@example.com" },
      },
    );
    const unnamed = resolvePlaybackRange(
      { startMs: 0, endMs: 1_000 },
      {
        id: "version-3",
        startMs: 100,
        endMs: 400,
        createdAt: new Date("2026-01-03T00:00:00.000Z"),
      },
    );
    assert.equal(fromEmail.editorName, "grace");
    assert.equal(unnamed.editorName, "Team member");
  });
});

describe("hasCustomClip", () => {
  it("is true only for a saved range", () => {
    assert.equal(hasCustomClip({ source: "saved" }), true);
    assert.equal(hasCustomClip({ source: "default" }), false);
  });
});

describe("getLatestVersion", () => {
  it("returns null for an empty list", () => {
    assert.equal(getLatestVersion([]), null);
  });

  it("returns the newest version without mutating the input", () => {
    const versions = [
      { id: "old", createdAt: new Date("2026-01-01T00:00:00.000Z") },
      { id: "new", createdAt: new Date("2026-02-01T00:00:00.000Z") },
    ];
    assert.equal(getLatestVersion(versions)?.id, "new");
    assert.equal(versions[0]?.id, "old");
  });
});
