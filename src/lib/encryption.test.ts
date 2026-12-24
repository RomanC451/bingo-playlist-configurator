import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { decrypt, encrypt } from "./encryption.ts";

describe("token encryption", () => {
  it("round-trips a secret and rejects tampered ciphertext", () => {
    process.env.AUTH_SECRET ||= "test-auth-secret";
    const encrypted = encrypt("spotify-token");
    assert.notEqual(encrypted, "spotify-token");
    assert.equal(decrypt(encrypted), "spotify-token");
    assert.throws(() => decrypt(encrypted.slice(0, -2) + "aa"));
  });
});
