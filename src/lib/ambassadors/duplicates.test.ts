import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fingerprintProof, proofConflicts } from "./duplicates.ts";
import { proofHash } from "./proof-hash.ts";

describe("ambassador proof duplicates", () => {
  it("matches a stored screenshot even when the older row has no hash", () => {
    const image = new Uint8Array([9, 8, 7]);
    const hash = proofHash(image);
    assert.equal(fingerprintProof({ proofHash: null, proofImage: image }), hash);
    assert.equal(
      proofConflicts(
        { proofHash: hash, proofUrl: null },
        [{ id: "old", proofHash: null, proofUrl: null, proofImage: image }],
      ),
      true,
    );
  });

  it("matches the same post link and ignores the row being reviewed", () => {
    const existing = [
      { id: "same", proofHash: "abc", proofUrl: "https://example.com/post", proofImage: null },
    ];
    assert.equal(
      proofConflicts({ proofHash: "other", proofUrl: "https://example.com/post" }, existing),
      true,
    );
    assert.equal(
      proofConflicts({ proofHash: "abc", proofUrl: null }, existing, "same"),
      false,
    );
  });
});
