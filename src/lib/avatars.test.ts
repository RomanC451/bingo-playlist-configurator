import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AVATAR_OPTIONS, findAvatarOption, isAllowedAvatarUrl } from "./avatars.ts";

describe("avatar allowlist", () => {
  it("accepts every configured avatar and rejects other urls", () => {
    for (const option of AVATAR_OPTIONS) {
      assert.equal(isAllowedAvatarUrl(option.url), true);
      assert.equal(findAvatarOption(option.url)?.id, option.id);
    }
    assert.equal(isAllowedAvatarUrl("https://example.com/avatar.png"), false);
    assert.equal(findAvatarOption("https://example.com/avatar.png"), null);
    assert.equal(findAvatarOption(null), null);
    assert.equal(findAvatarOption(undefined), null);
  });
});
