import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizeParticipantName, proofHash } from "./proof-hash.ts";

describe("ambassador proof helpers", () => {
  it("hashes the same screenshot to the same value", () => {
    const bytes = new Uint8Array([1, 2, 3]);
    assert.equal(proofHash(bytes), proofHash(new Uint8Array([1, 2, 3])));
    assert.notEqual(proofHash(bytes), proofHash(new Uint8Array([1, 2, 4])));
  });

  it("normalizes participant names for matching", () => {
    assert.equal(normalizeParticipantName("  Maria   Pop "), "maria pop");
  });
});
