import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LOCALE_COOKIE, localeCookie, parseLocale } from "./locale.ts";

describe("locale", () => {
  it("keeps English as the default language", () => {
    assert.equal(parseLocale(undefined), "en");
    assert.equal(parseLocale(null), "en");
    assert.equal(parseLocale("de"), "en");
    assert.equal(parseLocale("en"), "en");
    assert.equal(parseLocale("ro"), "ro");
  });

  it("writes the shared language cookie", () => {
    assert.equal(LOCALE_COOKIE, "app-locale");
    assert.equal(localeCookie("ro"), "app-locale=ro;path=/;max-age=31536000;SameSite=Lax");
    assert.equal(localeCookie("en"), "app-locale=en;path=/;max-age=31536000;SameSite=Lax");
  });
});
